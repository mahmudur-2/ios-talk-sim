// The offline test of her player (unit B2, check S 2): Player.swift, the app's own scheduling code, on a Mac with no sound
// device. AVAudioEngine renders offline (manual rendering); 4 pieces of a made-up tone go through the player.
// Then the two rules for his sound (SoundIn.swift), and her loudness and pause on a new engine.
//   swiftc modules/sound/ios/Player.swift modules/sound/ios/SoundIn.swift modules/sound/test/main.swift -o player-offline && ./player-offline
// Each check prints one line "player-offline ok: ..." or "player-offline FAIL: ..." (then exit 1); the last line is
// "player-offline: PASS".
// After each pull the test sleeps as long as the pulled sound lasts: never faster than it would play. Pulled as fast as it goes, Apple's
// node took piece 2 up one pull late in 16 of 80 engines in new processes (144 zeros, 6 ms, nothing lost); with pauses between the pulls in
// 0 of 40, side by side (modules/sound/measure, Dec 27, cloud run 52191140322). Every sample is compared as before.
import AVFoundation

let rate = 24000.0
let pieceFrames = 6000   // 250 ms, as her pieces
let block: AVAudioFrameCount = 512
let tail = 4096          // rendered after the last piece

// the made-up tone: 440 Hz at about half strength; piece n holds the samples (n - 1) * 6000 ..< n * 6000
let tone: [Int16] = (0..<4 * pieceFrames).map { Int16((sin(2 * .pi * 440 * Double($0) / rate + 0.3) * 16000).rounded()) }
let want: [Float] = tone.map { Float($0) / 32768 }

func check(_ ok: Bool, _ what: String) {
  print("player-offline \(ok ? "ok" : "FAIL"): \(what)")
  if !ok { exit(1) }
}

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

final class Rig {
  let engine = AVAudioEngine()
  let queue = DispatchQueue(label: "player-offline")
  let player: Player
  var events: [String] = []   // only on queue

  init() throws {
    let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1)!
    try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: block)   // before the mixer is touched
    player = Player(engine: engine, queue: queue, rate: rate)
    player.ended = { [unowned self] k in self.events.append("ended \(k.seq)") }
    player.dropped = { [unowned self] k, why, moved in self.events.append("dropped \(k.seq): \(why)\(moved ? " (moved)" : "")") }
    try engine.start()
  }

  func play(_ seq: Int, _ data: Data) {
    queue.sync { player.play(PieceKey(turn: 1, id: 1, seq: seq), rate: rate, pcm: data) }
  }

  func render(_ frames: Int) throws -> [Float] {
    let buffer = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: block)!
    var out: [Float] = []
    while out.count < frames {
      let status = try engine.renderOffline(AVAudioFrameCount(min(Int(block), frames - out.count)), to: buffer)
      if status != .success || buffer.frameLength == 0 { check(false, "a render call: status \(status.rawValue), \(buffer.frameLength) samples") }
      out += UnsafeBufferPointer(start: buffer.floatChannelData![0], count: Int(buffer.frameLength))
      usleep(UInt32(1_000_000 * Double(buffer.frameLength) / rate))   // as long as this sound lasts
    }
    return out
  }

  // Apple's handlers come on its own thread, then on queue: wait until `count` events have come (2 s at most), then 0.3 s more
  // for any event that should not come
  func settle(_ count: Int) -> [String] {
    let end = Date().addingTimeInterval(2)
    while Date() < end, queue.sync(execute: { events.count }) < count { usleep(10_000) }
    usleep(300_000)
    return queue.sync { events }
  }
}

print("player-offline: \(tone.count) samples of a made-up tone at \(Int(rate)) Hz in 4 pieces of \(pieceFrames)")

// 1. the 4 pieces whole
let a = try Rig()
for n in 1...4 { a.play(n, pcm(n)) }
let outA = try a.render(want.count + tail)
let diffA = firstDiff(outA[0..<want.count], want[...])
let atA = diffA.map { String($0) } ?? "none"
check(diffA == nil, "every sample of the 4 pieces in order, none lost and none added between pieces: \(want.count) samples, first difference at \(atA)")
check(outA[want.count...].allSatisfy { $0 == 0 }, "after piece 4 only silence (\(tail) samples): nothing added at the end")
let eventsA = a.settle(4)
check(eventsA == ["ended 1", "ended 2", "ended 3", "ended 4"], "ended 4 times in order: \(eventsA)")

// 2. a halt inside piece 2
let b = try Rig()
for n in 1...4 { b.play(n, pcm(n)) }
let half = pieceFrames + pieceFrames / 2
let before = try b.render(half)
_ = b.settle(1) // on a phone 125 ms pass between the end of piece 1 and this halt: Apple's handler for piece 1 comes first
b.queue.sync { b.player.halt() }
let after = try b.render(3 * pieceFrames)
let diffB = firstDiff(before[...], want[0..<half])
let atB = diffB.map { String($0) } ?? "none"
check(diffB == nil, "before the halt: piece 1 and half of piece 2 as given (\(half) samples), first difference at \(atB)")
check(after.allSatisfy { $0 == 0 }, "after the halt: silence at once (\(after.count) samples, \(after.filter { $0 != 0 }.count) not silent)")
let eventsB = b.settle(1)
check(eventsB == ["ended 1"], "after a halt inside piece 2: ended for piece 1 only, none for pieces 2, 3 and 4: \(eventsB)")

// 3. after the halt: a piece that cannot be played is dropped; the next piece plays from its first sample and ends
b.play(5, Data([1, 2, 3]))
b.play(6, pcm(1))
let again = try b.render(pieceFrames + tail)
check(firstDiff(again[0..<pieceFrames], want[0..<pieceFrames]) == nil && again[pieceFrames...].allSatisfy { $0 == 0 }, "after the halt the next piece plays whole, from its first sample")
let eventsC = b.settle(3)
check(eventsC.count == 3 && eventsC[1].hasPrefix("dropped 5: ") && eventsC[2] == "ended 6", "a piece of 3 bytes is dropped, the next one ends: \(eventsC)")

// 4. his cut-in: quieter, then silent where she is (a piece given meanwhile waits too), then on from the very next sample at full
let c = try Rig()
for n in 1...2 { c.play(n, pcm(n)) }
let cut = pieceFrames / 2
let loudPart = try c.render(cut)
c.queue.sync { c.player.pause() }
c.play(3, pcm(3))
let silent = try c.render(pieceFrames)
check(silent.allSatisfy { $0 == 0 }, "paused: silence, also with a new piece given (\(silent.count) samples)")
c.queue.sync { c.player.resume() }
let rest = try c.render(3 * pieceFrames - cut + tail)
check(firstDiff(loudPart[...], want[0..<cut]) == nil && firstDiff(rest[0..<(3 * pieceFrames - cut)], want[cut..<(3 * pieceFrames)]) == nil,
  "after the pause she goes on at the next sample: none lost, none twice")
let eventsD = c.settle(3)
check(eventsD == ["ended 1", "ended 2", "ended 3"], "ended once each, in order: \(eventsD)")
let d = try Rig()
d.queue.sync { d.player.volume(0.25) }
d.play(1, pcm(1))
let soft = try d.render(pieceFrames)
let top = soft[2000...].map { abs($0) }.max() ?? 0, full = want[2000..<pieceFrames].map { abs($0) }.max() ?? 0
check(abs(top / full - 0.25) < 0.02, "volume 0.25 gives a quarter of her loudness: \(top / full)")
d.queue.sync { d.player.pause(); d.player.halt(); d.player.volume(1) }
d.play(2, pcm(1))
let anew = try d.render(pieceFrames)
check(anew.contains { $0 != 0 }, "a halt ends a pause: the next piece sounds")

let e = try Rig()
e.play(1, pcm(1))
e.queue.sync { e.player.pause(); e.player.dropAll("test") }
e.play(2, pcm(1))
let still = try e.render(pieceFrames)
check(still.allSatisfy { $0 == 0 }, "the sound changed its way in a pause: the next piece waits too")
e.queue.sync { e.player.resume() }
let onward = try e.render(pieceFrames)
check(onward.contains { $0 != 0 }, "and it sounds after resume")

// the sound changes its way: each piece that waits goes back to be given again, in order, and so does one that comes while no engine runs; an engine that stops under
// her ends no piece (Apple calls the handlers of what waits also then)
let h = try Rig()
for n in 1...3 { h.play(n, pcm(n)) }
_ = try h.render(pieceFrames / 2)
h.queue.sync { h.player.dropAll("test") }
check(h.settle(3) == ["dropped 1: test (moved)", "dropped 2: test (moved)", "dropped 3: test (moved)"], "the pieces that wait go back in order: \(h.settle(3))")
let k = try Rig()
for n in 1...2 { k.play(n, pcm(n)) }
_ = try k.render(pieceFrames / 2)
k.engine.stop()
k.play(3, pcm(3))
let eventsK = k.settle(1)
check(!eventsK.isEmpty && eventsK.allSatisfy { $0.hasPrefix("dropped ") && $0.hasSuffix("(moved)") }, "the engine stops under her: nothing counts as ended, and a piece given then goes back: \(eventsK)")

// 5. a new engine in the middle of a talk: silent for him and as loud as the player before it
let f = try Rig(), g = try Rig()
let manner: Manner = f.queue.sync {   // as a move does it: read, then the pieces dropped and the player halted
  f.player.pause(); f.player.volume(0.25)
  let m = f.player.manner
  f.player.dropAll("test"); f.player.halt()
  return m
}
g.queue.sync { g.player.like(manner) }
g.play(1, pcm(1))
let waits = try g.render(pieceFrames)
check(manner.paused && waits.allSatisfy { $0 == 0 }, "a new engine in a pause: her piece waits there too")
g.queue.sync { g.player.resume() }
let quieter = try g.render(pieceFrames)[2000...].map { abs($0) }.max() ?? 0
check(quieter > 0 && abs(quieter / full - 0.25) < 0.02, "and then she is as loud as before: \(quieter / full)")

// 6. his sound on a road without call processing: is there any, and the first of two channels
let two = AVAudioFormat(standardFormatWithSampleRate: 48000, channels: 2)!, one = AVAudioFormat(standardFormatWithSampleRate: 48000, channels: 1)!
func sound(_ left: Float, _ right: Float) -> AVAudioPCMBuffer {   // 0.5 s
  let b = AVAudioPCMBuffer(pcmFormat: two, frameCapacity: 24000)!
  b.frameLength = 24000
  for i in 0..<24000 { b.floatChannelData![0][i] = i % 2 == 0 ? left : -left; b.floatChannelData![1][i] = i % 2 == 0 ? right : -right }
  return b
}
let dead = FirstSound(limit: 2)
check((0..<8).map { _ in dead.hear(sound(0, 0)) } == [nil, nil, nil, false, nil, nil, nil, false], "only zeros: said after 2 s, and after 2 s more")
check(dead.hear(sound(0, 0.00001)) == true && dead.hear(sound(0, 0)) == nil, "the softest hiss in any channel: there is sound, said once")
let left = firstChannel(sound(0.5, -0.5), one)
check(left?.frameLength == 24000 && left!.floatChannelData![0][0] == 0.5 && left!.floatChannelData![0][1] == -0.5, "two channels that would cancel each other: the first one, whole")

// 7. where her voice comes out after a new engine
check(mayPlay(phone: true, buds: true, now: "earbuds") && mayPlay(phone: false, buds: false, now: "speaker"), "the earbuds, or the loudspeaker as before: she may sound")
check(mayPlay(phone: false, buds: true, now: "speaker") && mayPlay(phone: false, buds: true, now: "unknown"), "the earbuds went away during the change, or a talk opens and finds none: she sounds where the phone does")
check(!mayPlay(phone: true, buds: true, now: "speaker"), "the music link did not come: another road")

print("player-offline: PASS")
