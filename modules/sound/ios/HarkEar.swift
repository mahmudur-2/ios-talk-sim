// The microphone of the ear that waits for her name (Hark.swift), for as long as no talk is open. PhoneSoundModule.swift owns it and calls everything in here on its own queue.
// - The music of other apps goes on as it was (mixWithOthers; the earbuds keep their music link, and the phone's own microphone hears), and so do their sounds and ticks.
// - An iPhone lets an app begin to hear only while it is in front. So for a talk it stops only when the talk's engine runs already, and after the talk it runs again before that one stops.
// - It rests by itself: in a talk, in a call or an alarm, and while the battery is under 30 % and nothing charges it. Afterwards it goes on by itself, where iOS lets it. Where not, he has to open the
//   app once: `stands` says touch, and where he cannot see that, a silent notice of the phone says it (`lost`), for as long as it is so.
// - Apple's sound can stop without a word. Where nothing came in for some seconds, a new engine is made.
import AVFoundation
import UIKit
import UserNotifications
import os

final class HarkEar {
  enum Rests: String { case talk, battery, away, touch }
  var stands: ((Rests?) -> Void)?                 // nil: it listens
  var safely: (@escaping () -> Void) -> Bool = { $0(); return true }   // false: Apple's part answered with an exception
  var lost = ""                                    // what the notice says; empty: there is none
  private(set) var engine: AVAudioEngine?

  private let hark: Hark, queue: DispatchQueue
  private let log = Logger(subsystem: "phone-sound", category: "hark")
  private var notices: [NSObjectProtocol] = [], changes: NSObjectProtocol?, looks: DispatchSourceTimer?
  private var talk = false, away = false, low = false, front = true, told: Rests?, first = true
  private let came = OSAllocatedUnfairLock(initialState: 0.0)   // when the last buffer came
  static let LOW: Float = 0.30, ENOUGH: Float = 0.35, SILENT = 4.0

  init(hark: Hark, queue: DispatchQueue) {
    self.hark = hark
    self.queue = queue
  }

  func on() {
    let center = NotificationCenter.default, session = AVAudioSession.sharedInstance()
    let on = { (name: Notification.Name, object: Any?, f: @escaping (HarkEar, Notification) -> Void) in
      center.addObserver(forName: name, object: object, queue: nil) { [weak self] note in self?.queue.async { if let self { f(self, note) } } }
    }
    notices = [
      on(AVAudioSession.interruptionNotification, session) { ear, note in
        guard let type = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt).flatMap(AVAudioSession.InterruptionType.init(rawValue:)) else { return }
        ear.away = type == .began
        if ear.away { ear.stop(); ear.tell(.away) } else { ear.goes() }
      },
      on(AVAudioSession.mediaServicesWereResetNotification, session) { ear, _ in ear.stop(); ear.goes() },
      // in front again: what another app or a call took may be free, and the end of it may never have been told
      on(UIApplication.didBecomeActiveNotification, nil) { ear, _ in ear.front = true; ear.away = false; ear.goes() },
      on(UIApplication.didEnterBackgroundNotification, nil) { ear, _ in ear.front = false },
    ]
    DispatchQueue.main.async {
      UIDevice.current.isBatteryMonitoringEnabled = true
      self.queue.async {
        guard !self.notices.isEmpty else { return }
        for name in [UIDevice.batteryLevelDidChangeNotification, UIDevice.batteryStateDidChangeNotification] { self.notices.append(on(name, nil) { ear, _ in ear.power() }) }
        self.power()
        self.goes()
      }
    }
    let t = DispatchSource.makeTimerSource(queue: queue)
    t.schedule(deadline: .now() + 2, repeating: 2, leeway: .milliseconds(500))
    t.setEventHandler { [weak self] in self?.look() }
    t.resume()
    looks = t
  }

  func off() {
    notices.forEach { NotificationCenter.default.removeObserver($0) }
    notices = []
    looks?.cancel()
    looks = nil
    stop()
    hark.forget()
    DispatchQueue.main.async { UIDevice.current.isBatteryMonitoringEnabled = false }
  }

  // A talk opens: nothing starts any more, and what runs runs on until the talk has its own engine (rest). It did not open: back
  func makesRoom() { talk = true }
  func rest() { stop(); tell(.talk) }
  // The talk is over. True: this ear has the session now, and it stays active
  func back() -> Bool { talk = false; goes(); return engine != nil }
  var inFront: Bool { front }

  private func power() {
    DispatchQueue.main.async {
      let level = UIDevice.current.batteryLevel, alone = UIDevice.current.batteryState == .unplugged   // -1: not known, as on a simulator
      self.queue.async {
        let was = self.low
        self.low = alone && level >= 0 && level < (was ? Self.ENOUGH : Self.LOW)
        if self.low == was { return }
        if self.low, self.engine != nil { self.stop(); self.tell(.battery) } else { self.goes() }
      }
    }
  }

  private func look() {
    guard !talk, !away, !low, !notices.isEmpty else { return }
    if engine == nil { return front ? goes() : () }
    let silent = ProcessInfo.processInfo.systemUptime - came.withLock { $0 }
    guard silent > Self.SILENT || engine?.isRunning != true else { return }
    log.error("nothing came in for \(silent, format: .fixed(precision: 1), privacy: .public) s: a new engine")
    again()
  }

  private func goes() {
    guard !notices.isEmpty, engine == nil else { return }
    if talk { return tell(.talk) }
    if away { return tell(.away) }
    if low { return tell(.battery) }
    guard let made = begins() else { return tell(.touch) }
    engine = made
    tell(nil)
  }

  // Apple's engine changed under us (earbuds in or out), or went silent: the old one stands until the new one runs, for a locked iPhone lets none begin where none runs
  private func again() {
    let old = engine
    engine = begins()
    if let old { old.inputNode.removeTap(onBus: 0); old.stop() }
    tell(engine == nil ? .touch : nil)
  }

  private func begins() -> AVAudioEngine? {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers, .defaultToSpeaker, .allowBluetoothA2DP])
      _ = try? session.setAllowHapticsAndSystemSoundsDuringRecording(true)   // else an iPhone is without ticks and short sounds for as long as it hears
      _ = try? session.setPrefersNoInterruptionsFromSystemAlerts(true)
      _ = try? session.setPreferredIOBufferDuration(0.09)
      try session.setActive(true)
      if let own = session.availableInputs?.first(where: { $0.portType == .builtInMic }) { try? session.setPreferredInput(own) }
    } catch {
      log.error("the session did not open: \(error.localizedDescription, privacy: .public)")
      return nil
    }
    let engine = AVAudioEngine()
    var format: AVAudioFormat?
    guard safely({ format = engine.inputNode.outputFormat(forBus: 0) }), let from = format, from.sampleRate > 0, from.channelCount > 0,
      let mono = AVAudioFormat(standardFormatWithSampleRate: from.sampleRate, channels: 1), let to = AVAudioFormat(standardFormatWithSampleRate: 16000, channels: 1),
      let converter = AVAudioConverter(from: mono, to: to) else { return nil }
    let hark = self.hark, came = self.came
    let takes: AVAudioNodeTapBlock = { heard, _ in
      came.withLock { $0 = ProcessInfo.processInfo.systemUptime }
      guard let one = firstChannel(heard, mono), let out = AVAudioPCMBuffer(pcmFormat: to, frameCapacity: AVAudioFrameCount(Double(one.frameLength) * 16000 / from.sampleRate) + 16) else { return }
      var given = false, error: NSError?
      converter.convert(to: out, error: &error) { _, status in
        status.pointee = given ? .noDataNow : .haveData
        defer { given = true }
        return given ? nil : one
      }
      guard error == nil, out.frameLength > 0, let x = out.floatChannelData?[0] else { return }
      hark.takes(Array(UnsafeBufferPointer(start: x, count: Int(out.frameLength))))
    }
    var no: String?
    came.withLock { $0 = ProcessInfo.processInfo.systemUptime }
    let held = safely {
      engine.inputNode.installTap(onBus: 0, bufferSize: 4096, format: from, block: takes)
      engine.prepare()
      do { try engine.start() } catch { no = error.localizedDescription }
    }
    guard held, no == nil else {
      log.error("it does not hear: \(no ?? "an exception", privacy: .public)")
      _ = safely { engine.inputNode.removeTap(onBus: 0); engine.stop() }
      return nil
    }
    if let changes { NotificationCenter.default.removeObserver(changes) }
    changes = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil) { [weak self] _ in
      self?.queue.asyncAfter(deadline: .now() + 0.3) { [weak self] in
        guard let self, self.engine === engine, !self.talk, !self.away else { return }
        self.again()
      }
    }
    return engine
  }

  private func stop() {
    if let changes { NotificationCenter.default.removeObserver(changes) }
    changes = nil
    if let engine { _ = safely { engine.inputNode.removeTap(onBus: 0); engine.stop() } }
    engine = nil
  }

  // It asks for nothing that he has not allowed already
  private func notice(_ on: Bool) {
    let center = UNUserNotificationCenter.current(), id = "hark"
    if on, !lost.isEmpty {
      let says = UNMutableNotificationContent()
      says.body = lost
      center.add(UNNotificationRequest(identifier: id, content: says, trigger: nil))
    } else {
      center.removeDeliveredNotifications(withIdentifiers: [id])
    }
  }

  private func tell(_ why: Rests?) {
    if !first, why == told { return }
    first = false
    told = why
    notice(why == .touch && !front)
    log.notice("\(why?.rawValue ?? "listens", privacy: .public)")
    stands?(why)
  }
}
