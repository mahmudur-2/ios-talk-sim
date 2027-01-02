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
// - Her voice never stops for good here: whatever takes the engine away under her pieces sends them back (`dropped` with moved), and JavaScript gives them again
//   once an engine runs (src/sound/phone.ts). Apple's notices: an interruption (a call that he takes, Siri, an alarm) gives `away`, and its end gives `away` off; a
//   route change gives `out`, with `lost` when the earbuds went away, and she goes on where the phone's sound goes; a change of the engine's input or output stops
//   the engine (restart() below); `way` tells how the microphone runs after each of these, and whether an engine runs at all; `first` whether a new road gives any sound;
// - no fault of the phone's sound ends the app: what AVFAudio answers with an exception becomes a no (safe() below), and JavaScript asks for a new engine.
// - while no talk is open and he lets it: the ear that waits for her name (Hark.swift, HarkEar.swift). What he says from there on goes into the talk that it opens, in front of what the talk's own
//   microphone hears (early).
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
  private var notices: [NSObjectProtocol] = []   // the session's, as long as a talk is open, also while no engine runs: the end of a call is one
  private var changes: NSObjectProtocol?         // the engine's own
  private var unlocks: NSObjectProtocol?
  private var told = ""        // the way out last told
  private var talking = false  // a talk is open, also while a new engine starts
  private var road = Road.call
  private var made: [String] = []   // the ways in and out that the engine was made for
  private var run = 0          // the number of the engine
  private var off = false      // something else has the sound now: `away` was told
  private var manner = Manner()   // how she plays, while no engine runs in an open talk
  private var chosen = false   // the phone's own microphone was asked for
  private var hark: Hark?, ear: HarkEar?   // the ear for her name, while he lets it
  private let early = OSAllocatedUnfairLock(initialState: [Data]?.none)   // his sound since her name, until the talk's microphone hears him. nil: she was not called

  public func definition() -> ModuleDefinition {
    Name("PhoneSound")
    Events("frame", "ended", "dropped", "out", "away", "way", "first", "called", "harks", "unlocked")

    AsyncFunction("open") { (road: String, buds: Bool, promise: Promise) in
      DispatchQueue.main.async {
        // behind a locked screen only an app that hears already may go on hearing (then she was called by her name), or one that a press of his asked to hear (plugins/TalkIntent.swift)
        guard UIApplication.shared.applicationState == .active || SoundBehind.may || self.early.withLock({ $0 != nil }) else {
          return promise.resolve(Self.no("sound", "the app is not in front"))
        }
        self.permission { granted in
          self.queue.async { promise.resolve(granted ? self.start(Road(rawValue: road) ?? .call, buds: buds) : Self.no("microphone", "the microphone is refused for this app")) }
        }
      }
    }
    AsyncFunction("move") { (road: String, buds: Bool, promise: Promise) in
      self.queue.async {
        guard self.talking else { return promise.resolve(Self.no("sound", "no talk is open")) }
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
    // Her name, heard by the phone itself. none: what it needs does not lie in this app. It begins only while the app is in front. lost: what a notice says when iOS did not give the microphone back
    Function("harkCan") { Hark.folder != nil }
    AsyncFunction("hark") { (on: Bool, lost: String, promise: Promise) in
      guard on else { return self.queue.async { self.deafens(); promise.resolve("off") } }
      self.permission { granted in
        self.queue.async { promise.resolve(granted ? self.harks(lost) : "microphone") }
      }
    }
    Function("play") { (turn: Int, id: Int, seq: Int, sampleRate: Double, pcm: Data) in
      let key = PieceKey(turn: turn, id: id, seq: seq)
      self.queue.async {
        guard let player = self.player else { return self.dropped(key, "no engine is there", self.talking) }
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
      self.queue.async { self.deafens(); self.close() }
    }
  }

  // On queue: the ear for her name opens, or stays as it is
  private func harks(_ lost: String) -> String {
    if ear != nil { return "ok" }
    guard let hark = hark ?? Hark(folder: Hark.folder) else { return "none" }
    self.hark = hark
    let ear = HarkEar(hark: hark, queue: queue)
    ear.lost = lost
    hark.more = { [early] pcm in early.withLock { $0?.append(pcm) } }   // only while she was called and the talk does not hear him yet
    hark.call = { [weak self] pcm in
      guard let self else { return }
      self.early.withLock { $0 = [pcm] }
      // whether anybody in the room may have called her, or he who has the phone in his hand
      DispatchQueue.main.async { self.sendEvent("called", ["locked": !UIApplication.shared.isProtectedDataAvailable, "front": UIApplication.shared.applicationState == .active]) }
      // nobody took it up: the ear waits for the next call
      self.queue.asyncAfter(deadline: .now() + 6) { [weak self] in if self?.talking == false { self?.taken() } }
    }
    ear.safely = { [weak self] calls in self?.safe(calls) ?? false }
    ear.stands = { [weak self] why in self?.sendEvent("harks", ["rests": why?.rawValue ?? ""]) }
    self.ear = ear
    if talking { ear.makesRoom() }
    unlocks = NotificationCenter.default.addObserver(forName: UIApplication.protectedDataDidBecomeAvailableNotification, object: nil, queue: nil) { [weak self] _ in self?.sendEvent("unlocked", [:]) }
    ear.on()
    return "ok"
  }

  private func deafens() {
    guard let ear else { return }
    self.ear = nil
    if let unlocks { NotificationCenter.default.removeObserver(unlocks) }
    unlocks = nil
    ear.off()
    taken()
    if !talking { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
  }

  // The talk's own microphone hears him now, or nobody took the call up
  private func taken() {
    early.withLock { $0 = nil }
    hark?.hush()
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
  // engine changes: the microphone's gate and her loudness stay, her pieces that wait go back.
  // buds: her voice is to come out of the earbuds. No piece of hers plays before this is over: each waits for the queue.
  private func start(_ wish: Road, buds: Bool, moving: Bool = false) -> [String: Any] {
    if moving { Self.bridge() } else { manner = Manner() }
    if moving, let old = self.player {
      manner = old.manner   // before stop(): its halt ends a pause
      old.dropAll("the phone's sound changed its way")
    }
    stop(moving: moving)
    talking = moving
    let session = AVAudioSession.sharedInstance()
    ear?.makesRoom()
    do {
      road = try prepare(session, wish)
    } catch {
      return failed("the session did not open: \(error.localizedDescription)", moving)
    }
    // Earbuds that come or go need a moment: their link to be the way out (1 s at most), then the input to have a format (both together 2 s: a change that fails here costs him the better
    // microphone for the rest of the talk, roads.ts). She goes on within 40 ms of the first and 0.1 s of the second
    let asked = ProcessInfo.processInfo.systemUptime
    func waits(_ each: TimeInterval, atMost most: TimeInterval) -> Bool {
      guard ProcessInfo.processInfo.systemUptime - asked < most else { return false }
      Thread.sleep(forTimeInterval: each)
      return true
    }
    while buds, Self.out(session.currentRoute) != "earbuds", waits(0.04, atMost: 1) {}
    if let no = refused(session, wish, buds, moving) { return no }
    var engine = make()
    while moving, hears(engine) == nil, waits(0.1, atMost: 2) { engine = make() }
    run += 1
    guard safe({ [engine] in _ = engine.mainMixerNode }) else { return failed("the phone's sound has no way out", moving) }
    let player = Player(engine: engine, queue: queue, rate: 24000)
    player.safely = { [weak self] calls in self?.safe(calls) ?? false }
    player.ended = { [weak self] k in self?.sendEvent("ended", ["turn": k.turn, "id": k.id, "seq": k.seq]) }
    player.dropped = { [weak self] k, why, moved in self?.dropped(k, why, moved) }
    player.like(manner)
    guard tap(engine) else { return failed("the microphone gives no sound format", moving) }
    if let no = runs(engine) {
      engine.inputNode.removeTap(onBus: 0)
      engine.stop()
      return failed("the engine did not start: \(no)", moving)
    }
    made = Self.ways(session)
    log.notice("open: road \(self.road.rawValue, privacy: .public), voice processing \(engine.inputNode.isVoiceProcessingEnabled, privacy: .public)")
    self.engine = engine
    self.player = player
    changes = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
      Self.bridge()
      self?.queue.async { self?.restart() }
    }
    if notices.isEmpty { observe(session) }
    if let no = refused(session, wish, buds, moving) { return no }   // they went while the engine started; from here on the notices tell it
    if !engine.isRunning { queue.async { [weak self] in self?.restart() } }   // it stopped before its notice was heard
    ear?.rest()
    off = false
    talking = true
    SoundBehind.runs()
    told = Self.out(session.currentRoute)
    return ["ok": true, "out": told, "clean": engine.inputNode.isVoiceProcessingEnabled, "facts": facts(session, engine)]   // clean: her own voice is taken out of the microphone
  }

  // AVFAudio answers some faults with an exception of Objective-C: an input whose format is gone, a tap in a format that the phone has just left, a player on an engine that has just stopped. Swift cannot
  // catch one, and the whole app would be gone. false: there was one, and this engine is good for nothing any more. calls touches only what it is given, nothing of this module: what an exception leaves
  // open there would stay open.
  private func safe(_ calls: @escaping () -> Void) -> Bool {
    do {
      try EXUtilities.catchException(calls)
      return true
    } catch {
      log.error("the phone's sound answered with an exception: \((error as NSError).domain, privacy: .public)")
      return false
    }
  }

  // The format in which the microphone gives its sound; nil: none now.
  private func hears(_ engine: AVAudioEngine) -> AVAudioFormat? {
    var now: AVAudioFormat?
    guard safe({ now = engine.inputNode.outputFormat(forBus: 0) }), let format = now, format.sampleRate > 0, format.channelCount > 0 else { return nil }
    return format
  }

  // The engine has the rate that the phone's microphone has now. With voice processing the two may differ, and nothing is wrong.
  private func fits(_ engine: AVAudioEngine) -> Bool {
    var same = false
    return safe({ same = engine.inputNode.inputFormat(forBus: 0).sampleRate == engine.inputNode.outputFormat(forBus: 0).sampleRate }) && same
  }

  // nil: the engine runs. Else why not.
  private func runs(_ engine: AVAudioEngine) -> String? {
    var no: String?
    let held = safe {
      engine.prepare()
      do { try engine.start() } catch { no = error.localizedDescription }
    }
    return held ? no : "an exception"
  }

  // The ways in and out, by the phone's own ids. Only to compare them; they go nowhere.
  private static func ways(_ session: AVAudioSession) -> [String] {
    let route = session.currentRoute
    return route.inputs.map { $0.uid } + [">"] + route.outputs.map { $0.uid }
  }

  // nil: her voice may come out where it does now (mayPlay). Else nothing of the engine is left, and JavaScript tries another road.
  private func refused(_ session: AVAudioSession, _ wish: Road, _ buds: Bool, _ moving: Bool) -> [String: Any]? {
    if mayPlay(phone: wish == .phone, buds: buds, now: Self.out(session.currentRoute)) { return nil }
    stop(moving: moving)
    return failed("the earbuds did not take her sound", moving)
  }

  private func make() -> AVAudioEngine {
    let engine = AVAudioEngine()
    guard road == .call else { return engine }   // a new engine has no voice processing
    var no: String?
    let held = safe { do { try engine.inputNode.setVoiceProcessingEnabled(true) } catch { no = error.localizedDescription } }
    if held, no == nil { return engine }
    log.error("voice processing did not start; the talk opens without it: \(no ?? "an exception", privacy: .public)")
    return held ? engine : AVAudioEngine()
  }

  // Locked, an iPhone puts an app to sleep soon after its sound has stopped. Between two engines there is none: this keeps the app awake for so long.
  private static func bridge() {
    ProcessInfo.processInfo.performExpiringActivity(withReason: "her voice changes its way") { over in
      if !over { Thread.sleep(forTimeInterval: 5) }
    }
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
    // Apple: a call that only rings (as a banner) then does not touch the sound; only one that he takes does
    _ = try? session.setPrefersNoInterruptionsFromSystemAlerts(true)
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
    let format = hears(engine), route = session.currentRoute
    return [
      "run": run, "road": road.rawValue, "in": Self.source(route), "out": Self.out(route),
      "rate": format?.sampleRate ?? 0, "channels": Int(format?.channelCount ?? 0), "processing": engine.inputNode.isVoiceProcessingEnabled,
      "mode": Self.mode(), "muted": Self.muted(), "delayMs": (session.inputLatency + session.ioBufferDuration) * 1000,
    ]
  }

  // Tells how the microphone runs after a change. stopped: no engine runs: it could not go on, or not yet. dead: whatever it says of itself
  private func way(dead: Bool = false) {
    guard let engine else { return }
    var e = facts(AVAudioSession.sharedInstance(), engine)
    e["stopped"] = dead || !engine.isRunning
    sendEvent("way", e)
  }

  // moving: the talk is still open, and its session stays active for the next try (in the background it could not come back); close() gives it back.
  private func failed(_ detail: String, _ moving: Bool) -> [String: Any] {
    if !moving, ear?.back() != true { _ = try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    return Self.no("sound", detail)
  }

  private static func no(_ why: String, _ detail: String) -> [String: Any] {
    return ["ok": false, "why": why, "detail": detail]
  }

  // His sound: the microphone's buffers, made 16 kHz 16-bit mono, sent while the mic is on. False: the input has no format.
  private func tap(_ engine: AVAudioEngine) -> Bool {
    let input = engine.inputNode
    guard let from = hears(engine),
      let to = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 16000, channels: 1, interleaved: true),
      let mono = AVAudioFormat(standardFormatWithSampleRate: from.sampleRate, channels: 1) else { return false }
    let new = road != .call, first = FirstSound(limit: 2), run = self.run
    let single = new && from.channelCount > 1   // the first channel alone: a mix of all can take his voice out. call stays as it always was
    guard let converter = AVAudioConverter(from: single ? mono : from, to: to) else { return false }
    let gate = mic, early = self.early
    let takes: AVAudioNodeTapBlock = { [weak self] heard, _ in
      if new, let live = first.hear(heard) { self?.queue.async { self?.first(run, live) } }
      let (on, fresh) = gate.withLock { (m: inout Mic) -> (Bool, Bool) in
        defer { m.fresh = false }
        return (m.on, m.fresh)
      }
      guard on else { return }
      if let before = early.withLock({ (e: inout [Data]?) -> [Data]? in defer { e = nil }; return e }) {   // since her name
        for pcm in before { self?.sendEvent("frame", ["pcm": pcm]) }
        self?.hark?.hush()
      }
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
    return safe { input.installTap(onBus: 0, bufferSize: 1024, format: from, block: takes) }
  }

  // On a road that is not call: whether the engine's microphone gives any sound (SoundIn.swift).
  private func first(_ run: Int, _ live: Bool) {
    guard run == self.run, engine != nil else { return }
    sendEvent("first", ["run": run, "live": live, "muted": Self.muted()])
  }

  private func observe(_ session: AVAudioSession) {
    let center = NotificationCenter.default
    notices = [
      center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: nil) { [weak self] note in
        guard let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init(rawValue:)) else { return }
        self?.queue.async { self?.away(type == .began) }
      },
      // Apple: every audio object is dead then, and new ones are to be made
      center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: session, queue: nil) { [weak self] _ in
        self?.queue.async { self?.way(dead: true) }
      },
      center.addObserver(forName: AVAudioSession.routeChangeNotification, object: session, queue: nil) { [weak self] _ in
        self?.queue.async { self?.routeChanged() }
      },
    ]
    #if compiler(>=6.4)   // Swift 6.4 comes with Xcode 27 and the iOS 27 SDK, where the session's life-cycle notices are
    if #available(iOS 27.0, *) {
      notices.append(center.addObserver(forName: AVAudioSession.didBecomeInactiveNotification, object: session, queue: nil) { [weak self] note in
        let context = note.userInfo?[AVAudioSession.deactivationContextKey] as? AVAudioSession.DeactivationContext
        guard context?.source != .app else { return }   // the talk gave it back itself
        self?.queue.async { self?.away(true) }
      })
      notices.append(center.addObserver(forName: AVAudioSession.resumptionRecommendationNotification, object: session, queue: nil) { [weak self] note in
        let context = note.userInfo?[AVAudioSession.resumptionContextKey] as? AVAudioSession.ResumptionContext
        guard context?.recommendation == .shouldResume else { return }
        self?.queue.async { self?.away(false) }
      })
    }
    #endif
  }

  // Something else has the phone's sound (a call that he took, Siri, an alarm), or has given it back. What becomes of the talk JavaScript decides (src/sound/roads.ts).
  private func away(_ on: Bool) {
    guard talking, on != off else { return }
    off = on
    if on { player?.dropAll("something else has the phone's sound") }
    sendEvent("away", ["on": on, "run": run])
  }

  // The way out changed, and her voice goes with it, also from the earbuds to the loudspeaker, as in a phone call. Where the engine stopped for it, restart() has its own notice.
  private func routeChanged() {
    guard engine != nil else { return }
    let now = Self.out(AVAudioSession.sharedInstance().currentRoute), was = told
    told = now
    if now != was { sendEvent("out", ["out": now, "lost": was == "earbuds"]) }
    way()
  }

  // Apple stopped the engine (the phone's input or output changed its rate or channels): her pieces that wait go back, his sound is tapped again in the new format, and the engine runs on. On the road
  // call always: Apple stops it there once after nearly every start, and a new one would only be stopped as well. On the others only while the ways in and out are the ones it was made for: once the
  // earbuds came or went, a used engine can keep the old format of its input. Whether an engine runs, `way` says; if not, JavaScript asks for a new one (move).
  // While the phone changes over, the input can have no format for a moment, and Apple's notice can come before the engine stops: then it looks again, 5 times 0.2 s apart.
  private func restart(_ tries: Int = 5) {
    guard let engine, let player, !off else { return }
    if engine.isRunning { return again(engine, tries) }
    player.dropAll("the phone's sound changed its way")
    engine.inputNode.removeTap(onBus: 0)
    if tries > 0, hears(engine) == nil { return again(engine, tries) }
    guard road == .call || (Self.ways(AVAudioSession.sharedInstance()) == made && fits(engine)) else { return way() }
    let no = tap(engine) ? runs(engine) : "the microphone gives no sound format"
    if let no { log.error("the engine did not start again: \(no, privacy: .public)") }
    way()
  }

  private func again(_ engine: AVAudioEngine, _ tries: Int) {
    guard tries > 0 else { return }
    queue.asyncAfter(deadline: .now() + 0.2) { [weak self] in
      guard let self, self.engine === engine else { return }   // the talk closed, or a new one is open
      self.restart(tries - 1)
    }
  }

  // On queue: her sound halted, the engine off. moving: the talk stays open, and with it the microphone's gate and the session's notices. The session stays as it is.
  private func stop(moving: Bool = false) {
    if let changes { NotificationCenter.default.removeObserver(changes) }
    changes = nil
    if !moving {
      notices.forEach { NotificationCenter.default.removeObserver($0) }
      notices = []
      mic.withLock { $0 = Mic() }
    }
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
    off = false
    SoundBehind.ends()
    taken()
    // behind a locked screen the ear for her name has to hear before the talk's engine stops; in front of him the music that she interrupted comes back first
    if let ear, !ear.inFront, ear.back() { return stop() }
    stop()
    defer { _ = ear?.back() }
    do {
      try AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    } catch {
      log.error("the session was not given back: \(error.localizedDescription, privacy: .public)")
    }
  }

  private func dropped(_ k: PieceKey, _ why: String, _ moved: Bool) {
    sendEvent("dropped", ["turn": k.turn, "id": k.id, "seq": k.seq, "why": why, "moved": moved])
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
