// The spike of unit B2: on this device, does the phone's sound open for playing and recording, does Apple's voice processing
// start, and do frames of the microphone come (silence counts)? It runs only when the app is started with the launch argument
// -soundSpike (the cloud workflow does that after stage A's flow), once, when the app has come to the front, and writes plain
// lines to the device's own log (subsystem "sound.spike"). Nothing leaves the device.
import AVFoundation
import ExpoModulesCore
import UIKit
import os

public class SoundSpike: ExpoAppDelegateSubscriber {
  private static var ran = false

  public func applicationDidBecomeActive(_ application: UIApplication) {
    guard ProcessInfo.processInfo.arguments.contains("-soundSpike"), !Self.ran else { return }
    Self.ran = true
    DispatchQueue.global().async { SpikeRun.run() }
  }
}

enum SpikeRun {
  static let log = Logger(subsystem: "sound.spike", category: "spike")

  static func say(_ line: String) {
    log.notice("sound-spike \(line, privacy: .public)")
  }

  @discardableResult
  static func attempt(_ what: String, _ step: () throws -> Void) -> Bool {
    do {
      try step()
      say("\(what): ok")
      return true
    } catch {
      say("\(what) error: \(error)")
      return false
    }
  }

  static func ports(_ list: [AVAudioSessionPortDescription]) -> String {
    list.isEmpty ? "none" : list.map { "\($0.portType.rawValue) (\($0.portName))" }.joined(separator: ", ")
  }

  static func run() {
    say("start")
    if #available(iOS 17.0, *) {
      let p = AVAudioApplication.shared.recordPermission
      say("record permission: \(p == .granted ? "granted" : p == .denied ? "denied" : "undetermined")")
    }
    let session = AVAudioSession.sharedInstance()
    attempt("session category") {
      try session.setCategory(.playAndRecord, mode: .voiceChat, options: [.defaultToSpeaker, .allowBluetoothHFP])
    }
    attempt("session active") { try session.setActive(true) }
    say("session: category \(session.category.rawValue), mode \(session.mode.rawValue), options \(session.categoryOptions.rawValue), sample rate \(session.sampleRate)")
    say("input available \(session.isInputAvailable); inputs: \(ports(session.currentRoute.inputs)); available inputs: \(ports(session.availableInputs ?? [])); outputs: \(ports(session.currentRoute.outputs))")

    let engine = AVAudioEngine()
    let input = engine.inputNode
    attempt("voice processing") { try input.setVoiceProcessingEnabled(true) }
    say("voice processing on: \(input.isVoiceProcessingEnabled)")
    let format = input.outputFormat(forBus: 0)
    say("input format: \(format)")
    if format.sampleRate > 0, format.channelCount > 0 {   // a tap on an input with no format stops the app
      let count = SpikeCount()
      input.installTap(onBus: 0, bufferSize: 1024, format: nil) { buffer, _ in count.add(Int(buffer.frameLength)) }
      _ = engine.mainMixerNode   // the mixer joins the output, so the engine plays (silence) while it records
      if attempt("engine start", { try engine.start() }) {
        Thread.sleep(forTimeInterval: 3)
        engine.stop()
      }
      input.removeTap(onBus: 0)
      let (samples, buffers) = count.read()
      say("frames: \(samples) samples in \(buffers) buffers in 3 s, at \(format.sampleRate) Hz = \(Double(samples) / format.sampleRate) s of sound")
    } else {
      say("frames: 0 samples (the input has no format, so no tap)")
    }
    attempt("session given back") { try session.setActive(false, options: .notifyOthersOnDeactivation) }
    say("end")
  }
}

// The tap block runs on a thread of the audio engine; the count is read after the engine has stopped.
final class SpikeCount: @unchecked Sendable {
  private let lock = NSLock()
  private var samples = 0
  private var buffers = 0

  func add(_ n: Int) {
    lock.lock()
    samples += n
    buffers += 1
    lock.unlock()
  }

  func read() -> (Int, Int) {
    lock.lock()
    defer { lock.unlock() }
    return (samples, buffers)
  }
}
