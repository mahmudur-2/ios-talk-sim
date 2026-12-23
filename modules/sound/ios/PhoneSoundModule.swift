// The native piece of the phone's sound (unit B2), for src/sound/phone.ts. A talk's sound, from open() to close():
// - the session: play and record, mode voiceChat, the loudspeaker by default and the earbuds when they are there
//   (defaultToSpeaker, allowBluetoothHFP); opened only while the app is in front; given back at the close with the notice to
//   other apps;
// - that is the road `call`. On the other roads (src/sound/roads.ts chooses; Road below) the mode is default and no voice processing
//   runs; move() starts a new engine on another road in the middle of a talk;
// - one AVAudioEngine with Apple's voice processing (if it cannot start, the talk opens without it and the log says so);
// - his sound: the microphone's buffers made 16 kHz 16-bit mono, sent as `frame` only while mic(true);
// - her sound: Player.swift (`ended`, `dropped`; volume, pause and resume for his cut-in);
// - the screen: awake(true) keeps it on while a talk is open; close() gives the phone's own lock time back;
// - Apple's notices: an interruption (and on iOS 27 the session's own "inactive") gives `taken`; a route change gives `out`,
//   with `lost` when the earbuds went away; a change of the engine's input or output starts the engine again;
//   `way` tells how the microphone runs after each of these, and `first` whether a new road gives any sound.
// Nothing is written to a file, and nothing leaves the phone from here.
import AVFoundation
import ExpoModulesCore
import UIKit
import os

// How his sound is taken. plain: no processing. studio: plain with the earbuds' high quality microphone (iOS 26, where the port has it, else
// plain). phone: the phone's own microphone, her voice in the earbuds over their music link.
private enum Road: String {
  case call, plain, studio, phone
}

private struct Mic {
  var on = false
  var fresh = false   // turned on since the tap's last buffer
}

public class PhoneSoundModule: Module {
  private let queue = DispatchQueue(label: "phone-sound")   // every change of the talk's sound runs here
  private let log = Logger(subsystem: "phone-sound", category: "sound")
  private let mic = OSAllocatedUnfairLock(initialState: Mic())
  private var engine: AVAudioEngine?
  private var player: Player?
  private var observers: [NSObjectProtocol] = []
  private var told = ""        // the way out last told
  private var gone = false     // `taken` was told for this talk
  private var talking = false  // a talk is open, also while a new engine starts
  private var road = Road.call
  private var run = 0          // the number of the engine
  private var moved = false    // this talk was on a road that is not call
  private var manner = Manner()   // how she plays, while no engine runs in an open talk
  private var chosen = false   // the phone's own microphone was asked for

  public func definition() -> ModuleDefinition {
    Name("PhoneSound")
    Events("frame", "ended", "dropped", "out", "taken", "way", "first")

    AsyncFunction("open") { (road: String, buds: Bool, promise: Promise) in
      DispatchQueue.main.async {
        guard UIApplication.shared.applicationState == .active else {
          return promise.resolve(Self.no("sound", "the app is not in front"))
        }
        self.permission { granted in
          self.queue.async { promise.resolve(granted ? self.start(Road(rawValue: road) ?? .call, buds: buds) : Self.no("microphone", "the microphone is refused for this app")) }
        }
      }
    }
    AsyncFunction("move") { (road: String, buds: Bool, promise: Promise) in
      self.queue.async {
        guard self.talking, !self.gone else { return promise.resolve(Self.no("sound", "no talk is open")) }
        promise.resolve(self.start(Road(rawValue: road) ?? .call, buds: buds, moving: true))
      }
    }
    // Whether earbuds are there, before a talk opens: the session must be one that records, or it names no input. It is not made active.
    AsyncFunction("ears") { (promise: Promise) in
      self.queue.async {
        let session = AVAudioSession.sharedInstance()
        if !self.talking { _ = try? session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothHFP]) }
        promise.resolve(Self.ears(session))
      }
    }
    Function("roads") { (keep: String?) -> String? in
      if let keep { UserDefaults.standard.set(keep, forKey: "phone-sound-roads") }
      return UserDefaults.standard.string(forKey: "phone-sound-roads")
    }
    Function("close") {
      self.awake(false)
      self.queue.async { self.close() }
    }
    Function("mic") { (on: Bool) in
      self.mic.withLock { m in
        if on && !m.on { m.fresh = true }
        m.on = on
      }
    }
    Function("play") { (turn: Int, id: Int, seq: Int, sampleRate: Double, pcm: Data) in
      let key = PieceKey(turn: turn, id: id, seq: seq)
      self.queue.async {
        guard let player = self.player else { return self.dropped(key, "no talk is open, or the earbuds went away") }
        player.play(key, rate: sampleRate, pcm: pcm)
      }
    }
    // manner: said between two engines, for the next one
    Function("halt") { self.queue.async { self.manner.paused = false; self.player?.halt() } }
    Function("volume") { (v: Double) in self.queue.async { self.manner.volume = Float(v); self.player?.volume(Float(v)) } }
    Function("pause") { self.queue.async { self.manner.paused = true; self.player?.pause() } }
    Function("awake") { (on: Bool) in self.awake(on) }
    Function("resume") { self.queue.async { self.manner.paused = false; self.player?.resume() } }
    OnDestroy {
      self.awake(false)
      self.queue.async { self.close() }
    }
  }

  // The screen does not lock by itself while a talk is open. Apple: the idle timer is off only while it is needed.
  private func awake(_ on: Bool) {
    DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
  }

  private func permission(_ done: @escaping (Bool) -> Void) {
    if #available(iOS 17.0, *) {
      switch AVAudioApplication.shared.recordPermission {
      case .granted: done(true)
      case .denied: done(false)
      default: AVAudioApplication.requestRecordPermission { done($0) }
      }
    } else {
      let session = AVAudioSession.sharedInstance()
      switch session.recordPermission {
      case .granted: done(true)
      case .denied: done(false)
      default: session.requestRecordPermission { done($0) }
      }
    }
  }

  // On queue: the session, the engine (with voice processing on the road call), his sound and her player. moving: a talk is open, and only its
  // engine changes: the microphone's gate and her loudness stay, her pieces that wait are dropped.
  // buds: her voice must come out of the earbuds. No piece of hers plays before this is over: each waits for the queue.
  private func start(_ wish: Road, buds: Bool, moving: Bool = false) -> [String: Any] {
    if !moving { manner = Manner() }
    if moving, let old = self.player {
      manner = old.manner   // before stop(): its halt ends a pause
      old.dropAll("the phone's sound changed its way")
    }
    stop(keepMic: moving)
    talking = moving
    let was = moving ? told : ""
    let session = AVAudioSession.sharedInstance()
    do {
      road = try prepare(session, wish)
    } catch {
      return failed("the session did not open: \(error.localizedDescription)", moving)
    }
    var waits = buds ? 5 : 0
    while waits > 0, Self.out(session.currentRoute) != "earbuds" {   // the earbuds' link can need a moment to be the way out: 1 s at most
      waits -= 1
      Thread.sleep(forTimeInterval: 0.2)
    }
    if let no = refused(session, wish, buds, was, moving) { return no }
    var engine = make()
    var tries = moving ? 5 : 0
    while tries > 0, engine.inputNode.outputFormat(forBus: 0).sampleRate == 0 {   // while earbuds change over, the input can have no format for a moment
      tries -= 1
      Thread.sleep(forTimeInterval: 0.2)
      engine = make()
    }
    run += 1
    let player = Player(engine: engine, queue: queue, rate: 24000)
    player.ended = { [weak self] k in self?.sendEvent("ended", ["turn": k.turn, "id": k.id, "seq": k.seq]) }
    player.dropped = { [weak self] k, why in self?.dropped(k, why) }
    player.like(manner)
    guard tap(engine) else { return failed("the microphone gives no sound format", moving) }
    do {
      engine.prepare()
      try engine.start()
    } catch {
      engine.inputNode.removeTap(onBus: 0)
      return failed("the engine did not start: \(error.localizedDescription)", moving)
    }
    log.notice("open: road \(self.road.rawValue, privacy: .public), voice processing \(engine.inputNode.isVoiceProcessingEnabled, privacy: .public)")
    self.engine = engine
    self.player = player
    observe(session, engine)
    if let no = refused(session, wish, buds, was, moving) { return no }   // they went while the engine started; from here on the notices tell it
    gone = false
    talking = true
    moved = road != .call || (moving && moved)
    told = Self.out(session.currentRoute)
    return ["ok": true, "out": told, "clean": engine.inputNode.isVoiceProcessingEnabled, "facts": facts(session, engine)]   // clean: her own voice is taken out of the microphone
  }

  // nil: her voice may come out where it does now (wayOut). Else nothing of the engine is left. Earbuds that are gone: told as routeChanged tells
  // it (T12), and nothing starts any more in this talk.
  private func refused(_ session: AVAudioSession, _ wish: Road, _ buds: Bool, _ was: String, _ moving: Bool) -> [String: Any]? {
    let now = Self.out(session.currentRoute)
    switch wayOut(phone: wish == .phone, buds: buds, was: was, now: now) {
    case .go:
      return nil
    case .again:
      stop(keepMic: moving)
      return failed("the earbuds did not take her sound", moving)
    case .lost:
      stop(keepMic: moving)
      gone = true
      told = now
      sendEvent("out", ["out": now, "lost": true])
      return Self.no("sound", "the earbuds went away")
    }
  }

  private func make() -> AVAudioEngine {
    let engine = AVAudioEngine()
    guard road == .call else { return engine }   // a new engine has no voice processing
    do {
      try engine.inputNode.setVoiceProcessingEnabled(true)
    } catch {
      log.error("voice processing did not start; the talk opens without it: \(error.localizedDescription, privacy: .public)")
    }
    return engine
  }

  // The session for a road, active. Gives the road it is: plain when studio was asked for and is not there.
  private func prepare(_ session: AVAudioSession, _ wish: Road) throws -> Road {
    var road = wish
    if wish == .call {
      try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
    } else {
      let options: AVAudioSession.CategoryOptions = [.defaultToSpeaker, wish == .phone ? .allowBluetoothA2DP : .allowBluetoothHFP]
      if wish == .studio, !studio(session, options) { road = .plain }
      if road != .studio { try session.setCategory(.playAndRecord, mode: .default, options: options) }
    }
    try session.setActive(true)
    if road == .phone {   // Apple: only after the category is set and the session is active
      if let own = session.availableInputs?.first(where: { $0.portType == .builtInMic }) {
        try session.setPreferredInput(own)
        chosen = true
      }
    } else if chosen {
      try? session.setPreferredInput(nil)
      chosen = false
    }
    return road
  }

  // Apple: high quality recording with the default mode only, iOS 26, and each Bluetooth microphone says whether it can. False, also when the
  // session refuses it: plain.
  private func studio(_ session: AVAudioSession, _ options: AVAudioSession.CategoryOptions) -> Bool {
    #if compiler(>=6.2)   // Swift 6.2 comes with Xcode 26 and the iOS 26 SDK
    if #available(iOS 26.0, *) {
      do {
        try session.setCategory(.playAndRecord, mode: .default, options: options.union(.bluetoothHighQualityRecording))
      } catch {
        log.error("high quality recording was refused: \(error.localizedDescription, privacy: .public)")
        return false
      }
      return (session.availableInputs ?? []).contains { $0.bluetoothMicrophoneExtension?.highQualityRecording.isSupported == true }
    }
    #endif
    return false
  }

  // How the microphone runs now: numbers and fixed words (src/sound/roads.ts), never a port's own name.
  private func facts(_ session: AVAudioSession, _ engine: AVAudioEngine) -> [String: Any] {
    let format = engine.inputNode.outputFormat(forBus: 0), route = session.currentRoute
    return [
      "run": run, "road": road.rawValue, "in": Self.source(route), "out": Self.out(route),
      "rate": format.sampleRate, "channels": Int(format.channelCount), "processing": engine.inputNode.isVoiceProcessingEnabled,
      "mode": Self.mode(), "muted": Self.muted(), "delayMs": (session.inputLatency + session.ioBufferDuration) * 1000,
    ]
  }

  // Tells how the microphone runs after a change. stopped: the engine stopped for it and could not go on.
  private func way(stopped: Bool = false) {
    guard let engine, !gone else { return }
    var e = facts(AVAudioSession.sharedInstance(), engine)
    e["stopped"] = stopped
    sendEvent("way", e)
  }

  // moving: the talk is still open, and its session stays active for the next try (in the background it could not come back); close() gives it back.
  private func failed(_ detail: String, _ moving: Bool) -> [String: Any] {
    if !moving { _ = try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    return Self.no("sound", detail)
  }

  private static func no(_ why: String, _ detail: String) -> [String: Any] {
    return ["ok": false, "why": why, "detail": detail]
  }

  // His sound: the microphone's buffers, made 16 kHz 16-bit mono, sent while the mic is on. False: the input has no format.
  private func tap(_ engine: AVAudioEngine) -> Bool {
    let input = engine.inputNode
    let from = input.outputFormat(forBus: 0)
    guard from.sampleRate > 0, from.channelCount > 0,   // a tap on an input with no format stops the app
      let to = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true),
      let mono = AVAudioFormat(standardFormatWithSampleRate: from.sampleRate, channels: 1) else { return false }
    let new = road != .call, first = FirstSound(limit: 2), run = self.run
    let single = new && from.channelCount > 1   // the first channel alone: a mix of all can take his voice out. call stays as it always was
    guard let converter = AVAudioConverter(from: single ? mono : from, to: to) else { return false }
    let gate = mic
    input.installTap(onBus: 0, bufferSize: 1024, format: from) { [weak self] heard, _ in
      if new, let live = first.hear(heard) { self?.queue.async { self?.first(run, live) } }
      let (on, fresh) = gate.withLock { (m: inout Mic) -> (Bool, Bool) in
        defer { m.fresh = false }
        return (m.on, m.fresh)
      }
      guard on else { return }
      guard let buffer = single ? firstChannel(heard, mono) : heard else { return }
      if fresh { converter.reset() }   // nothing of the sound from before the mic went off
      let capacity = AVAudioFrameCount(Double(buffer.frameLength) * to.sampleRate / from.sampleRate) + 16
      guard let out = AVAudioPCMBuffer(pcmFormat: to, frameCapacity: capacity) else { return }
      var given = false
      var error: NSError?
      converter.convert(to: out, error: &error) { _, status in
        if given {
          status.pointee = .noDataNow
          return nil
        }
        given = true
        status.pointee = .haveData
        return buffer
      }
      guard error == nil, out.frameLength > 0, let samples = out.int16ChannelData?[0] else { return }
      self?.sendEvent("frame", ["pcm": Data(bytes: samples, count: Int(out.frameLength) * 2)])
    }
    return true
  }

  // On a road that is not call: whether the engine's microphone gives any sound (SoundIn.swift).
  private func first(_ run: Int, _ live: Bool) {
    guard run == self.run, engine != nil, !gone else { return }
    sendEvent("first", ["run": run, "live": live, "muted": Self.muted()])
  }

  private func observe(_ session: AVAudioSession, _ engine: AVAudioEngine) {
    let center = NotificationCenter.default
    observers = [
      center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: nil) { [weak self] note in
        let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init(rawValue:))
        guard type == .began else { return }
        self?.queue.async { self?.taken() }
      },
      center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: session, queue: nil) { [weak self] _ in
        self?.queue.async { self?.taken() }
      },
      center.addObserver(forName: AVAudioSession.routeChangeNotification, object: session, queue: nil) { [weak self] note in
        let reason = (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt).flatMap(AVAudioSession.RouteChangeReason.init(rawValue:))
        let before = note.userInfo?[AVAudioSessionRouteChangePreviousRouteKey] as? AVAudioSessionRouteDescription
        self?.queue.async { self?.routeChanged(reason, before) }
      },
      center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
        self?.queue.async { self?.restart() }
      },
    ]
    #if compiler(>=6.4)   // Swift 6.4 comes with Xcode 27 and the iOS 27 SDK, where the session's life-cycle notices are
    if #available(iOS 27.0, *) {
      observers.append(center.addObserver(forName: AVAudioSession.didBecomeInactiveNotification, object: session, queue: nil) { [weak self] _ in
        self?.queue.async { self?.taken() }
      })
    }
    #endif
  }

  // A call or another app took the sound: told once; the talk closes it (close()).
  private func taken() {
    guard engine != nil, !gone else { return }
    gone = true
    sendEvent("taken")
  }

  private func routeChanged(_ reason: AVAudioSession.RouteChangeReason?, _ before: AVAudioSessionRouteDescription?) {
    guard engine != nil else { return }
    let now = Self.out(AVAudioSession.sharedInstance().currentRoute)
    // a change of the road can itself look like earbuds that went away: then they are still the way out
    let lost = reason == .oldDeviceUnavailable && before.map(Self.out) == "earbuds" && !(moved && now == "earbuds")
    defer { if !lost { way() } }
    guard lost || now != told else { return }
    if lost { player?.halt(); player = nil }   // T12: her sound never jumps to the loudspeaker; her pieces are dropped until close()
    told = now
    sendEvent("out", ["out": now, "lost": lost])
  }

  // Apple stopped the engine (the phone's input or output changed its rate or channels): her pieces that wait are dropped, his
  // sound is tapped again in the new format, and the engine runs on. If it cannot, the sound is gone: taken.
  // While earbuds change over, the input can have no format for a moment: then it is tried again, 5 times 0.2 s apart.
  private func restart(_ tries: Int = 5) {
    guard let engine, let player, !gone, !engine.isRunning else { return }
    player.dropAll("the phone's sound changed its way")
    engine.inputNode.removeTap(onBus: 0)
    if tries > 0, engine.inputNode.outputFormat(forBus: 0).sampleRate == 0 {
      queue.asyncAfter(deadline: .now() + 0.2) { [weak self] in
        guard let self, self.engine === engine else { return }   // the talk closed, or a new one is open
        self.restart(tries - 1)
      }
      return
    }
    do {
      guard tap(engine) else { throw NSError(domain: "phone-sound", code: 1) }
      engine.prepare()
      try engine.start()
      way()
    } catch {
      log.error("the engine did not start again: \(error.localizedDescription, privacy: .public)")
      if road == .call { taken() } else { way(stopped: true) }   // on another road a new engine is tried first (move)
    }
  }

  // On queue: the notices unheard, the mic off, her sound halted, the engine off. The session stays as it is.
  private func stop(keepMic: Bool = false) {
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers = []
    if !keepMic { mic.withLock { $0 = Mic() } }
    player?.halt()
    engine?.inputNode.removeTap(onBus: 0)
    engine?.stop()
    engine = nil
    player = nil
  }

  // The talk closes: everything off, and the session given back with the notice to other apps. Safe twice.
  private func close() {
    guard engine != nil || talking else { return }
    talking = false
    stop()
    do {
      try AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    } catch {
      log.error("the session was not given back: \(error.localizedDescription, privacy: .public)")
    }
  }

  private func dropped(_ k: PieceKey, _ why: String) {
    sendEvent("dropped", ["turn": k.turn, "id": k.id, "seq": k.seq, "why": why])
  }

  // Earbuds are connected: told by the devices. Only before a talk opens; once the session is active its way out says it (out), since he can
  // choose the loudspeaker by hand while they stay connected.
  private static func ears(_ session: AVAudioSession) -> Bool {
    let mics: [AVAudioSession.Port] = [.headsetMic, .bluetoothHFP, .bluetoothLE]
    return out(session.currentRoute) == "earbuds" || (session.availableInputs ?? []).contains { mics.contains($0.portType) }
  }

  private static func source(_ route: AVAudioSessionRouteDescription) -> String {
    guard let port = route.inputs.first?.portType else { return "none" }
    switch port {
    case .builtInMic: return "phone"
    case .bluetoothHFP, .bluetoothLE: return "bluetooth"
    case .headsetMic: return "wired"
    case .usbAudio: return "usb"
    default: return "other"
    }
  }

  private static func mode() -> String {
    switch AVCaptureDevice.activeMicrophoneMode {
    case .standard: return "standard"
    case .voiceIsolation: return "isolation"
    case .wideSpectrum: return "wide"
    @unknown default: return "other"
    }
  }

  private static func muted() -> Bool {
    if #available(iOS 17.0, *) { return AVAudioApplication.shared.isInputMuted }
    return false
  }

  // The way out, as her line names it; never a guess.
  static func out(_ route: AVAudioSessionRouteDescription) -> String {
    let ears: [AVAudioSession.Port] = [.headphones, .usbAudio, .bluetoothHFP, .bluetoothA2DP, .bluetoothLE]
    let ports = route.outputs.map { $0.portType }
    if ports.contains(where: { ears.contains($0) }) { return "earbuds" }
    return ports.contains(.builtInSpeaker) ? "speaker" : "unknown"
  }
}
