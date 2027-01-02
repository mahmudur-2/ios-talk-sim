// The offline test of the ear that waits for a call (modules/sound/ios/Hark.swift), inside a simulator (.github/workflows/hark-try.yml): the app's own code, with no microphone and no session. The call is made up here: two words out of a sample
// sound that the makers of the model give with it. So this file knows nothing of her name.
//   swiftc -F <folder with SherpaOnnxC.framework> -framework SherpaOnnxC modules/sound/ios/Hark.swift modules/sound/test/hark/main.swift -o hark-offline
//   ./hark-offline <folder with hark-call.txt and the recogniser> <a sound with the call> <second in which the call ends> <a sound without it>
// Each check prints one line "hark-offline ok: ..." or "hark-offline FAIL: ..." (then exit 1); the last line is "hark-offline: PASS".
import AVFoundation

func check(_ ok: Bool, _ what: String) {
  print("hark-offline \(ok ? "ok" : "FAIL"): \(what)")
  if !ok { exit(1) }
}

func sound(_ path: String) -> [Float] {
  guard let file = try? AVAudioFile(forReading: URL(fileURLWithPath: path)), file.fileFormat.sampleRate == 16000,
    let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(file.length)), (try? file.read(into: buffer)) != nil, let x = buffer.floatChannelData?[0] else { return [] }
  return Array(UnsafeBufferPointer(start: x, count: Int(buffer.frameLength)))
}
func hiss(_ seconds: Double) -> [Float] { (0..<Int(seconds * 16000)).map { _ in Float.random(in: -0.0005...0.0005) } }

// the phone's way: 93 ms at a time. Gives the seconds at which it heard the call, and his sound from there on
func hears(_ hark: Hark, _ x: [Float]) -> (at: [Double], sound: Data) {
  let lock = NSLock(), step = 1488
  var at: [Double] = [], all = Data(), now = 0
  hark.forget()
  hark.call = { pcm in lock.withLock { at.append(Double(now) / 16000); all = pcm } }
  hark.more = { pcm in lock.withLock { all.append(pcm) } }
  for from in stride(from: 0, to: x.count - step, by: step) {
    lock.withLock { now = from + step }
    hark.takes(Array(x[from..<(from + step)]))
    hark.settled()                                   // as if the sound came as slowly as it is spoken
  }
  return (at, all)
}

let args = CommandLine.arguments
guard args.count == 5, let ends = Double(args[3]) else { print("four things are asked for, see the head"); exit(2) }
guard let hark = Hark(folder: URL(fileURLWithPath: args[1])) else { check(false, "the recogniser and the call lie there"); exit(1) }
check(Hark(folder: URL(fileURLWithPath: "/nowhere")) == nil, "without the files there is no such ear")

let call = sound(args[2]), other = sound(args[4]), quiet = 3.0
check(!call.isEmpty && !other.isEmpty, "the two sounds lie there, 16 kHz")
for (loud, how) in [(Float(1), "as it is"), (0.06, "24 dB quieter, as from across a room")] {
  let (at, all) = hears(hark, hiss(quiet) + call.map { $0 * loud } + hiss(1))
  check(at.count == 1 && abs(at[0] - quiet - ends) < 1.5, "the call \(how): heard once, \(at.map { String(format: "%.1f s", $0 - quiet) })")
  let left = Double(call.count) / 16000 + 1 - ends
  check(Double(all.count) / 32000 > left, "and what is said behind it goes on to the app: \(all.count / 32) ms, without a hole")
  hark.hush()
}
check(hears(hark, hiss(1) + other + hiss(1)).at.isEmpty, "another sound: no call")
check(hears(hark, hiss(20)).at.isEmpty, "a quiet room: no call")
print("hark-offline: PASS")
