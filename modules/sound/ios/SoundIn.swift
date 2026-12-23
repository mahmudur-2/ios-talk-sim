// Small rules for the roads of his microphone. Plain AVFoundation (no Expo, no session), so the offline test
// (modules/sound/test/main.swift) runs this same code on a Mac.
import AVFoundation

// The first word on the sound of an engine: nil: nothing to say yet, or said already; true: a sample that is not zero came (a real
// microphone always hisses); false: `limit` seconds of exact zeros and nothing else, said again after each further `limit`.
final class FirstSound {
  private let limit: Double
  private var zeros = 0.0
  private var over = false

  init(limit: Double) { self.limit = limit }

  func hear(_ buffer: AVAudioPCMBuffer) -> Bool? {
    guard !over, buffer.frameLength > 0, let data = buffer.floatChannelData else { return nil }
    let count = Int(buffer.frameLength) * buffer.stride
    let planes = buffer.format.isInterleaved ? 1 : Int(buffer.format.channelCount)
    for c in 0..<planes {
      for i in 0..<count where data[c][i] != 0 {
        over = true
        return true
      }
    }
    zeros += Double(buffer.frameLength) / buffer.format.sampleRate
    guard zeros >= limit else { return nil }
    zeros = 0
    return false
  }
}

// Where her voice would come out of a new engine. again: it must be the earbuds and their music link did not come (the road phone), so another
// road is tried; lost: it came out of the earbuds before, and they are gone, so she must not sound at all. was: before the move, "" at the
// opening; now: the way out once the session is active. Both as PhoneSoundModule.out names them.
enum WayOut { case go, again, lost }
func wayOut(phone: Bool, buds: Bool, was: String, now: String) -> WayOut {
  if now == "earbuds" { return .go }
  if phone && buds { return .again }
  return was == "earbuds" ? .lost : .go
}

// The first channel alone, as a new buffer of `mono` (the same rate, 32-bit float, one channel); nil: it has no such sound.
func firstChannel(_ buffer: AVAudioPCMBuffer, _ mono: AVAudioFormat) -> AVAudioPCMBuffer? {
  guard buffer.frameLength > 0, let from = buffer.floatChannelData?[0],
    let one = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: buffer.frameLength), let to = one.floatChannelData?[0] else { return nil }
  one.frameLength = buffer.frameLength
  let step = buffer.stride
  for i in 0..<Int(buffer.frameLength) { to[i] = from[i * step] }
  return one
}
