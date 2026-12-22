// The native piece of the phone's sound (unit B2), for src/sound/phone.ts. A talk's sound, from open() to close():
// - the session: play and record, mode voiceChat, the loudspeaker by default and the earbuds when they are there
//   (defaultToSpeaker, allowBluetoothHFP); opened only while the app is in front; given back at the close with the notice to
//   other apps;
// - one AVAudioEngine with Apple's voice processing (if it cannot start, the talk opens without it and the log says so);
// - his sound: the microphone's buffers made 16 kHz 16-bit mono, sent as `frame` only while mic(true);
// - her sound: Player.swift (`ended`, `dropped`; volume, pause and resume for his cut-in);
// - the screen: awake(true) keeps it on while a talk is open; close() gives the phone's own lock time back;
// - Apple's notices: an interruption (and on iOS 27 the session's own "inactive") gives `taken`; a route change gives `out`,
//   with `lost` when the earbuds went away; a change of the engine's input or output starts the engine again.
// Nothing is written to a file, and nothing leaves the phone from here.
import AVFoundation
import ExpoModulesCore
import UIKit
import os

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

  public func definition() -> ModuleDefinition {
    Name("PhoneSound")
    Events("frame", "ended", "dropped", "out", "taken")

    AsyncFunction("open") { (promise: Promise) in
      DispatchQueue.main.async {
        guard UIApplication.shared.applicationState == .active else {
          return promise.resolve(Self.no("sound", "the app is not in front"))
        }
        self.permission { granted in
          self.queue.async { promise.resolve(granted ? self.start() : Self.no("microphone", "the microphone is refused for this app")) }
        }
      }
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
    Function("halt") { self.queue.async { self.player?.halt() } }
    Function("volume") { (v: Double) in self.queue.async { self.player?.volume(Float(v)) } }
    Function("pause") { self.queue.async { self.player?.pause() } }
    Function("awake") { (on: Bool) in self.awake(on) }
    Function("resume") { self.queue.async { self.player?.resume() } }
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

  // On queue: the session, the engine with voice processing, his sound and her player.
  private func start() -> [String: Any] {
    stop()
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
      try session.setActive(true)
    } catch {
      return failed("the session did not open: \(error.localizedDescription)")
    }
    let engine = AVAudioEngine()
    do {
      try engine.inputNode.setVoiceProcessingEnabled(true)
    } catch {
      log.error("voice processing did not start; the talk opens without it: \(error.localizedDescription, privacy: .public)")
    }
    let player = Player(engine: engine, queue: queue, rate: 24000)
    player.ended = { [weak self] k in self?.sendEvent("ended", ["turn": k.turn, "id": k.id, "seq": k.seq]) }
    player.dropped = { [weak self] k, why in self?.dropped(k, why) }
    guard tap(engine) else { return failed("the microphone gives no sound format") }
    do {
      engine.prepare()
      try engine.start()
    } catch {
      engine.inputNode.removeTap(onBus: 0)
      return failed("the engine did not start: \(error.localizedDescription)")
    }
    log.notice("open: voice processing \(engine.inputNode.isVoiceProcessingEnabled, privacy: .public)")
    self.engine = engine
    self.player = player
    gone = false
    told = Self.out(session.currentRoute)
    observe(session, engine)
    return ["ok": true, "out": told, "clean": engine.inputNode.isVoiceProcessingEnabled]   // clean: her own voice is taken out of the microphone
  }

  private func failed(_ detail: String) -> [String: Any] {
    _ = try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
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
      let converter = AVAudioConverter(from: from, to: to) else { return false }
    let gate = mic
    input.installTap(onBus: 0, bufferSize: 1024, format: from) { [weak self] buffer, _ in
      let (on, fresh) = gate.withLock { (m: inout Mic) -> (Bool, Bool) in
        defer { m.fresh = false }
        return (m.on, m.fresh)
      }
      guard on else { return }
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
    let lost = reason == .oldDeviceUnavailable && before.map(Self.out) == "earbuds"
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
    } catch {
      log.error("the engine did not start again: \(error.localizedDescription, privacy: .public)")
      taken()
    }
  }

  // On queue: the notices unheard, the mic off, her sound halted, the engine off. The session stays as it is.
  private func stop() {
    observers.forEach { NotificationCenter.default.removeObserver($0) }
    observers = []
    mic.withLock { $0 = Mic() }
    player?.halt()
    engine?.inputNode.removeTap(onBus: 0)
    engine?.stop()
    engine = nil
    player = nil
  }

  // The talk closes: everything off, and the session given back with the notice to other apps. Safe twice.
  private func close() {
    guard engine != nil else { return }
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

  // The way out, as her line names it; never a guess.
  static func out(_ route: AVAudioSessionRouteDescription) -> String {
    let ears: [AVAudioSession.Port] = [.headphones, .usbAudio, .bluetoothHFP, .bluetoothA2DP, .bluetoothLE]
    let ports = route.outputs.map { $0.portType }
    if ports.contains(where: { ears.contains($0) }) { return "earbuds" }
    return ports.contains(.builtInSpeaker) ? "speaker" : "unknown"
  }
}
