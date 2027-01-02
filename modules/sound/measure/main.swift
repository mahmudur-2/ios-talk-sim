// A measurement of her player, not a check: what does Apple's player node give at the seam between two pieces? It judges nothing.
// Player.swift is the app's own; AVAudioEngine renders offline, as in modules/sound/test/main.swift, where most calls here come from.
//   swiftc -O modules/sound/ios/Player.swift modules/sound/ios/SoundIn.swift modules/sound/measure/main.swift -o player-measure && ./player-measure
// With names of ways behind it, it runs only those. The last line of a run with no name is "player-measure: done".
import AVFoundation

let rate = 24000.0
let pieceFrames = 6000   // 250 ms, as her pieces
let block: AVAudioFrameCount = 512
let tail = 4096          // rendered after the last piece

// the made-up tone: at 437.3 Hz no piece is like another, so a piece that is late, cut or swapped can be told
let tone: [Int16] = (0..<4 * pieceFrames).map { Int16((sin(2 * .pi * 437.3 * Double($0) / rate + 0.3) * 16000).rounded()) }
let want: [Float] = tone.map { Float($0) / 32768 }

func pcm(_ n: Int) -> Data {
  var d = Data(capacity: 2 * pieceFrames)
  for s in tone[(n - 1) * pieceFrames ..< n * pieceFrames] { withUnsafeBytes(of: s.littleEndian) { d.append(contentsOf: $0) } }
  return d
}

// the first index where two runs of samples differ by more than a third of one 16-bit step, or nil
func firstDiff(_ a: ArraySlice<Float>, _ b: ArraySlice<Float>) -> Int? {
  if a.count != b.count { return min(a.count, b.count) }
  return zip(a, b).enumerated().first { abs($0.element.0 - $0.element.1) > 1e-5 }?.offset
}

// A way of feeding the node. Times in microseconds.
struct Way {
  let name: String
  let says: String
  var wait: UInt32 = 0       // between the giving and the first pull
  var held = false           // the player is paused while the pieces are given
  var pull = 512             // samples in one pull
  var pace: UInt32 = 0       // between two pulls; 0: as fast as it goes
  var lead = 24000           // a piece is given when at most so many samples of the ones before it are left; 24000: all at once
  var last = false           // given right before a pull, not right after one
  var bare = false           // Apple's node alone, without Player.swift
  var silent = false         // bare: a completion type that has no meaning offline, so no handler comes at a seam
  var prepare = false        // bare: prepare(withFrameCount:) after each piece
  var slow = false           // after each pull a sleep as long as its sound lasts: the pace of modules/sound/test/main.swift
}

let ways: [Way] = [
  Way(name: "all", says: "as the test: all 4 pieces, then pulls of 512 as fast as it goes"),
  Way(name: "wait", says: "as all, but 30 ms between the giving and the first pull", wait: 30_000),
  Way(name: "held", says: "as all, but the pieces are given before the node starts", held: true),
  Way(name: "edge", says: "as all, but pulls of 500: each seam lies between two pulls", pull: 500),
  Way(name: "bare", says: "as all, but Apple's node alone, without Player.swift", bare: true),
  Way(name: "silent", says: "as bare, and no completion handler comes at a seam", bare: true, silent: true),
  Way(name: "paced", says: "all 4 pieces, then a pull each 21 ms, as on a phone", pace: 21_000),
  Way(name: "short", says: "paced, each piece given about 21 ms before the pull that needs it", pace: 21_000, lead: 512),
  Way(name: "last", says: "paced, each piece given right before the pull that needs it", pace: 21_000, lead: 512, last: true),
  Way(name: "prepare", says: "as bare, and prepare(withFrameCount:) after each piece", bare: true, prepare: true),
]

// Each of these in a new process: one engine, 0.3 s of rest, another while the first is still there.
let freshWays: [Way] = [
  Way(name: "fresh", says: "as all: the test as it was until Dec 27"),
  Way(name: "fresh paced", says: "all 4 pieces, then the test's own pace", slow: true),
  Way(name: "fresh wait", says: "as all, but 30 ms between the giving and the first pull", wait: 30_000),
]

final class Rig {
  let engine = AVAudioEngine()
  let queue = DispatchQueue(label: "player-measure")
  let way: Way
  let player: Player?
  let node: AVAudioPlayerNode?   // bare: in place of the player
  var given = 0
  var out: [Float] = []
  var trouble: String? = nil

  init(_ way: Way) throws {
    self.way = way
    let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)!
    try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: block)   // before the mixer is touched
    if way.bare {
      let own = AVAudioPlayerNode()
      engine.attach(own)
      engine.connect(own, to: engine.mainMixerNode, format: format)
      node = own
      player = nil
    } else {
      node = nil
      player = Player(engine: engine, queue: queue, rate: rate)
    }
    try engine.start()
    if let player = player { player.dropped = { [unowned self] _, why, _ in self.trouble = "the player dropped a piece: \(why)" } }
  }

  // The pieces that are due now.
  func feed() {
    while given < 4, given * pieceFrames - out.count <= way.lead {
      given += 1
      give(given)
    }
  }

  private func give(_ n: Int) {
    let data = pcm(n)
    if let player = player {
      queue.sync { player.play(PieceKey(turn: 1, id: 1, seq: n), rate: rate, pcm: data) }
      return
    }
    guard let node = node else { return }
    let buffer = AVAudioPCMBuffer(pcmFormat: AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)!, frameCapacity: AVAudioFrameCount(pieceFrames))!
    buffer.frameLength = AVAudioFrameCount(pieceFrames)
    for i in 0..<pieceFrames { buffer.floatChannelData![0][i] = want[(n - 1) * pieceFrames + i] }
    let callback: AVAudioPlayerNodeCompletionCallbackType = way.silent ? .dataPlayedBack : .dataRendered
    let prepare = way.prepare
    queue.sync {
      node.scheduleBuffer(buffer, at: nil, options: [], completionCallbackType: callback) { _ in }
      if prepare { node.prepare(withFrameCount: AVAudioFrameCount(pieceFrames)) }
      if !node.isPlaying { node.play() }
    }
  }

  func pause() { if let player = player { queue.sync { player.pause() } } }
  func resume() { if let player = player { queue.sync { player.resume() } } }

  // `frames` more samples, in pulls as the test makes them.
  func render(_ frames: Int) throws {
    let buffer = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: block)!
    let end = out.count + frames
    while out.count < end {
      let status = try engine.renderOffline(AVAudioFrameCount(min(way.pull, end - out.count)), to: buffer)
      if status != .success || buffer.frameLength == 0 {
        trouble = "a pull gave status \(status.rawValue), \(buffer.frameLength) samples"
        out += [Float](repeating: 0, count: end - out.count)
        return
      }
      out += UnsafeBufferPointer(start: buffer.floatChannelData![0], count: Int(buffer.frameLength))
      if way.slow { usleep(UInt32(1_000_000 * Double(buffer.frameLength) / rate)) }
    }
  }

  // Nothing of Apple's or of the player's comes back to this rig after it.
  func end() {
    if let player = player { queue.sync { player.halt() } }
    if let node = node { queue.sync { node.stop() } }
    engine.stop()
  }

  // What came: in words, and how many zeros stood at the first difference.
  func what() -> (String, Int) {
    if let trouble = trouble { return (trouble, 0) }
    guard let at = firstDiff(out[0..<want.count], want[...]) else {
      return (out[want.count...].allSatisfy { $0 == 0 } ? "as given" : "as given, then more sound after the last piece", 0)
    }
    let zeros = (out[at...].firstIndex { $0 != 0 } ?? out.count) - at, from = at + zeros, n = 256
    let place = "first difference at \(at), sample \(at % pieceFrames) of piece \(at / pieceFrames + 1)"
    if from + n > out.count { return ("\(place): zeros to the end", zeros) }
    // which sample of the tone does the sound go on with?
    let next = (0...(want.count - n)).first { firstDiff(out[from..<(from + n)], want[$0..<($0 + n)]) == nil }
    guard let k = next else {
      return ("\(place): something else, came \(Array(out[at..<(at + 8)])), due \(Array(want[at..<min(at + 8, want.count)]))", zeros)
    }
    let m = min(out.count - from, want.count - k)
    let rest = firstDiff(out[from..<(from + m)], want[k..<(k + m)]) == nil ? "the rest whole" : "and another difference later"
    let edge = from % way.pull == 0 ? "at the start of a pull" : "inside a pull"
    if zeros > 0 && k == at { return ("\(place): zeros, then WHOLE BUT LATE by as many, \(edge), \(rest)", zeros) }
    if zeros > 0 && k == from { return ("\(place): zeros, then ON TIME, ITS START LOST by as many, \(edge), \(rest)", zeros) }
    return ("\(place): goes on with sample \(k % pieceFrames) of piece \(k / pieceFrames + 1), \(k - at) samples left out and \(from - k) late, \(edge), \(rest)", zeros)
  }
}

// One round of a way with `count` engines side by side.
func once(_ way: Way, _ count: Int) throws -> [(String, Int)] {
  var rigs: [Rig] = []
  for _ in 0..<count { rigs.append(try Rig(way)) }
  let frames = want.count + tail
  for r in rigs {
    if way.held { r.pause() }
    r.feed()
    if way.held { r.resume() }
  }
  if way.wait > 0 { usleep(way.wait) }
  while rigs[0].out.count < frames {
    for r in rigs {
      if way.last { r.feed() }
      try r.render(way.pace == 0 ? frames : min(way.pull, frames - r.out.count))
    }
    if !way.last { for r in rigs { r.feed() } }
    if way.pace > 0 { usleep(way.pace) }
  }
  for r in rigs { r.end() }
  return rigs.map { $0.what() }
}

struct Seen {
  var runs = 0
  var kinds: [String: [Int]] = [:]

  mutating func add(_ all: [(String, Int)]) {
    for (what, zeros) in all {
      runs += 1
      kinds[what] = (kinds[what] ?? []) + [zeros]
    }
  }

  func say(_ name: String) {
    let good = (kinds["as given"] ?? []).count
    print("\(name): \(runs) runs, \(runs - good) differed")
    for (what, zeros) in kinds where what != "as given" {
      print("  \(zeros.count) times: \(what); zeros there: \(zeros.min() ?? 0) to \(zeros.max() ?? 0), the first ones \(Array(zeros.prefix(8)))")
    }
  }
}

// 0.3 s of rest and one engine (so it was in both red runs of the test), then 9 engines straight on; again and again for 5 s.
// The paced ways: 20 engines side by side, no rest.
func measure(_ way: Way) throws {
  print("\(way.name): \(way.says)")
  var rested = Seen(), straight = Seen()
  let end = Date().addingTimeInterval(5)
  while Date() < end {
    if way.pace > 0 {
      straight.add(try once(way, 20))
    } else {
      usleep(300_000)
      rested.add(try once(way, 1))
      for _ in 0..<9 { straight.add(try once(way, 1)) }
    }
  }
  if way.pace == 0 { rested.say("\(way.name), after a rest") }
  straight.say("\(way.name), straight on")
}

// The two engines of a new process, in one line, so that the lines can be counted.
func fresh(_ way: Way) throws {
  let first = try Rig(way)
  first.feed()
  if way.wait > 0 { usleep(way.wait) }
  try first.render(want.count + tail)
  usleep(300_000)
  let second = try Rig(way)
  second.feed()
  if way.wait > 0 { usleep(way.wait) }
  try second.render(want.count + tail)
  let a = first.what(), b = second.what()
  print("\(way.name): engine 1 \(a.0), zeros there: \(a.1) | engine 2 \(b.0), zeros there: \(b.1)")
  first.end()
  second.end()
}

let asked = Array(CommandLine.arguments.dropFirst())
for way in freshWays where asked.isEmpty || asked.contains(way.name) { try fresh(way) }
for way in ways where asked.isEmpty || asked.contains(way.name) { try measure(way) }
if asked.isEmpty { print("player-measure: done") }
