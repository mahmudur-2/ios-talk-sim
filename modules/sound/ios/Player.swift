// The player of her sound: her pieces in a row on one AVAudioPlayerNode. Plain AVFoundation (no Expo, no session), so the
// offline test (modules/sound/test/main.swift) runs this same code on a Mac with no sound device.
// - A piece that follows another joins it sample after sample: each buffer is scheduled with no time, so (Apple) "the new one
//   plays immediately following the last one".
// - `ended` only when a piece has played to its end, in order: Apple's callback type dataPlayedBack on a sound device. With no
//   device (offline rendering) Apple gives that type no meaning ("applicable only when the engine is rendering to/from an audio
//   device"); there the end of rendering is the end of the output: dataRendered.
// - halt(): silent at once (the node stops). Apple also calls the handlers of the buffers a stop clears, so each handler carries
//   the generation of its piece, and a halt makes every older one stale: nothing halted gets `ended`.
// - A piece that cannot be played gets `dropped`, with its why.
// Every method runs on `queue`; every handler of Apple's comes back to it (a player is never stopped inside Apple's handler).
import AVFoundation

struct PieceKey: Equatable {
  let turn: Int
  let id: Int
  let seq: Int
}

final class Player {
  var ended: (PieceKey) -> Void = { _ in }
  var dropped: (PieceKey, String) -> Void = { _, _ in }

  private let engine: AVAudioEngine
  private let queue: DispatchQueue
  private let node = AVAudioPlayerNode()
  private let callback: AVAudioPlayerNodeCompletionCallbackType
  private var format: AVAudioFormat
  private var generation = 0
  private var waiting: [PieceKey] = []   // given to the node and not ended yet, in order

  // Made before the engine starts. rate: the rate her pieces come at (her contract: 24000 Hz).
  init(engine: AVAudioEngine, queue: DispatchQueue, rate: Double) {
    self.engine = engine
    self.queue = queue
    callback = engine.isInManualRenderingMode ? .dataRendered : .dataPlayedBack
    format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)!
    engine.attach(node)
    engine.connect(node, to: engine.mainMixerNode, format: format)
  }

  // Behind the pieces that wait. pcm: 16-bit mono little-endian samples at `rate`.
  func play(_ key: PieceKey, rate: Double, pcm: Data) {
    guard engine.isRunning else { return dropped(key, "the sound engine is not running") }
    guard (8000.0...192_000.0).contains(rate), pcm.count >= 2, pcm.count % 2 == 0,
      let piece = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1) else {
      return dropped(key, "not 16-bit mono sound at a usable rate: \(pcm.count) bytes at \(rate) Hz")
    }
    if rate != format.sampleRate {
      guard waiting.isEmpty else { return dropped(key, "\(rate) Hz while a piece at \(format.sampleRate) Hz plays") }
      node.stop()
      engine.disconnectNodeOutput(node)
      engine.connect(node, to: engine.mainMixerNode, format: piece)   // Apple: reconnect only upstream of a mixer (this is)
      format = piece
    }
    let frames = AVAudioFrameCount(pcm.count / 2)
    guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames), let out = buffer.floatChannelData?[0] else {
      return dropped(key, "no buffer for \(frames) samples")
    }
    buffer.frameLength = frames
    pcm.withUnsafeBytes { raw in
      for i in 0..<Int(frames) {
        out[i] = Float(Int16(littleEndian: raw.loadUnaligned(fromByteOffset: 2 * i, as: Int16.self))) / 32768
      }
    }
    let generation = self.generation
    waiting.append(key)
    node.scheduleBuffer(buffer, at: nil, options: [], completionCallbackType: callback) { [weak self] _ in
      guard let self else { return }
      self.queue.async { self.finished(key, generation) }
    }
    if !node.isPlaying {
      guard engine.isRunning else {   // the engine stopped since the check above: play() would stop the whole app
        waiting.removeAll { $0 == key }
        return dropped(key, "the sound engine is not running")
      }
      node.play()
    }
  }

  // Silent at once; the pieces that wait are forgotten and get nothing.
  func halt() {
    generation += 1
    waiting.removeAll()
    node.stop()
  }

  // The engine stopped by itself (the phone's sound changed its way): every piece that waits is dropped.
  func dropAll(_ why: String) {
    let lost = waiting
    halt()
    lost.forEach { dropped($0, why) }
  }

  // Apple's handlers can reach `queue` in any order (they come from its own threads). The pieces play in a row on one node,
  // so the end of a piece is also the end of every piece before it: those end first, in order; their own handlers find nothing.
  private func finished(_ key: PieceKey, _ generation: Int) {
    guard generation == self.generation, let i = waiting.firstIndex(of: key) else { return }
    let done = waiting[...i]
    waiting.removeFirst(i + 1)
    done.forEach { ended($0) }
  }
}
