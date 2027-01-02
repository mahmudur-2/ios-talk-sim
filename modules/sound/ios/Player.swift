// The player of her sound: her pieces in a row on one AVAudioPlayerNode. Plain AVFoundation (no Expo, no session), so the
// offline test (modules/sound/test/main.swift) runs this same code on a Mac with no sound device.
// - A piece that follows another joins it sample after sample: each buffer is scheduled with no time, so (Apple) "the new one
//   plays immediately following the last one".
// - `ended` only when a piece has played to its end, in order: Apple's callback type dataPlayedBack on a sound device. With no
//   device (offline rendering) Apple gives that type no meaning ("applicable only when the engine is rendering to/from an audio
//   device"); there the end of rendering is the end of the output: dataRendered.
// - halt(): silent at once (the node stops). Apple also calls the handlers of the buffers a stop clears, so each handler carries
//   the generation of its piece, and a halt makes every older one stale: nothing halted gets `ended`.
// - pause() and resume(): silent where she is, and on from there (Apple: the player's sample time does not advance while it is
//   paused). A piece given meanwhile waits too: nothing but resume() or halt() ends a pause, dropAll() neither.
// - A piece that cannot be played gets `dropped`, with its why. moved: nothing is wrong with the piece, its engine stopped or went away under it: JavaScript keeps it and
//   gives it again once the sound stands (src/sound/phone.ts). Apple calls the handlers of what waits also when the engine stops by itself: none of that counts as ended.
// Every method runs on `queue`; every handler of Apple's comes back to it (a player is never stopped inside Apple's handler).
import AVFoundation

struct PieceKey: Equatable {
  let turn: Int
  let id: Int
  let seq: Int
}

// How she plays: silent for him or not, and how loud. A new engine in the middle of a talk takes it from the one before.
struct Manner {
  var paused = false
  var volume: Float = 1
}

final class Player {
  var ended: (PieceKey) -> Void = { _ in }
  var dropped: (_ key: PieceKey, _ why: String, _ moved: Bool) -> Void = { _, _, _ in }
  var safely: (_ calls: @escaping () -> Void) -> Bool = { $0(); return true }   // false: AVFAudio answered with an exception (PhoneSoundModule.swift gives one that catches it)

  private let engine: AVAudioEngine
  private let queue: DispatchQueue
  private let node = AVAudioPlayerNode()
  private let callback: AVAudioPlayerNodeCompletionCallbackType
  private var format: AVAudioFormat
  private var generation = 0
  private var paused = false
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
    guard engine.isRunning else { return dropped(key, "the sound engine is not running", true) }
    guard (8000.0...192_000.0).contains(rate), pcm.count >= 2, pcm.count % 2 == 0,
      let piece = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1) else {
      return dropped(key, "not 16-bit mono sound at a usable rate: \(pcm.count) bytes at \(rate) Hz", false)
    }
    if rate != format.sampleRate {
      guard waiting.isEmpty else { return dropped(key, "\(rate) Hz while a piece at \(format.sampleRate) Hz plays", false) }
      node.stop()
      engine.disconnectNodeOutput(node)
      engine.connect(node, to: engine.mainMixerNode, format: piece)   // Apple: reconnect only upstream of a mixer (this is)
      format = piece
    }
    let frames = AVAudioFrameCount(pcm.count / 2)
    guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frames), let out = buffer.floatChannelData?[0] else {
      return dropped(key, "no buffer for \(frames) samples", false)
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
    if !node.isPlaying && !paused {
      guard engine.isRunning, safely({ [node] in node.play() }) else {   // the engine stopped since the check above: play() is an exception then
        return dropAll("the sound engine is not running")
      }
    }
  }

  // Silent at once; the pieces that wait are forgotten and get nothing.
  func halt() {
    generation += 1
    paused = false
    waiting.removeAll()
    node.stop()
  }

  // Her loudness, 0 to 1 (the node's input of the mixer after it).
  func volume(_ v: Float) {
    node.volume = min(1, max(0, v))
  }

  // Read it before a halt: that ends a pause.
  var manner: Manner { Manner(paused: paused, volume: node.volume) }

  // For a player that has played nothing yet.
  func like(_ m: Manner) {
    paused = m.paused
    volume(m.volume)
  }

  func pause() {
    paused = true
    node.pause()
  }

  func resume() {
    guard paused else { return }
    paused = false
    guard !waiting.isEmpty, engine.isRunning else { return }   // play() on a stopped engine is an exception
    if !safely({ [node] in node.play() }) { dropAll("the sound engine is not running") }
  }

  // The engine stopped, or is about to go (the phone's sound changed its way): every piece that waits goes back, in order.
  func dropAll(_ why: String) {
    let lost = waiting, silent = paused
    halt()
    paused = silent                      // she was silent for him: the pieces that come next wait for resume() or halt() too
    lost.forEach { dropped($0, why, true) }
  }

  // Apple's handlers can reach `queue` in any order (they come from its own threads). The pieces play in a row on one node,
  // so the end of a piece is also the end of every piece before it: those end first, in order; their own handlers find nothing.
  private func finished(_ key: PieceKey, _ generation: Int) {
    guard generation == self.generation else { return }
    guard engine.isRunning else { return dropAll("the sound engine stopped") }
    guard let i = waiting.firstIndex(of: key) else { return }
    let done = waiting[...i]
    waiting.removeFirst(i + 1)
    done.forEach { ended($0) }
  }
}
