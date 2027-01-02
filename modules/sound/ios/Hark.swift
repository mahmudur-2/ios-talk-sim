// Hears one call on the phone itself ("Hey" and her name), for as long as he lets it (PhoneSoundModule.swift owns it, src/sound/hark.ts decides when). Nothing that it hears is written anywhere, and
// nothing leaves the phone: the last seconds lie in memory, and only when the call was heard do they go the way of his own sound, so that no word behind the name is lost.
// - Its engine has no voice processing and takes the phone's own microphone, and the music of other apps goes on.
// - Two small models that were not made for any name (k2-fsa/sherpa-onnx, on the phone's own processor). The first looks for the call in the several ways in which people say it, and is easily content; the
//   second hears the same seconds once more and is strict. What to look for lies in the app as a text (hark-*.txt, laid in where the app is signed); without these files there is no such ear.
// - Evened: a voice across the room is made as loud as one beside the phone, for the models know no quiet voices.
// - In a quiet room no model runs: they wait until something is louder than the room, and then hear the half second before it too.
import AVFoundation
import SherpaOnnxC
import os

private let RATE = 16000

// The sound of the last seconds: 16 kHz, one channel, as the microphone gave it
struct Ring {
  private var all: [Float], at = 0
  private(set) var count = 0   // all that ever came in
  init(seconds: Double) { all = [Float](repeating: 0, count: Int(seconds * Double(RATE))) }

  mutating func add(_ x: UnsafeBufferPointer<Float>) {
    for v in x {
      all[at] = v
      at = at + 1 == all.count ? 0 : at + 1
    }
    count += x.count
  }

  // the last n samples, or as many as there are
  func last(_ n: Int) -> [Float] {
    let n = min(n, count, all.count), from = (at - n + all.count) % all.count
    return n == 0 ? [] : from + n <= all.count ? Array(all[from..<(from + n)]) : Array(all[from...]) + Array(all[..<(from + n - all.count)])
  }

  mutating func forget() {
    for i in all.indices { all[i] = 0 }
    at = 0
    count = 0
  }
}

// Makes a far voice as loud as a near one. Its level rises at once and falls slowly, so that the breath between two words is not blown up
struct Even {
  var level: Float = 0
  static let to: Float = 0.1, most: Float = 40, falls: Float = 0.9985   // falls: for each 10 ms; half after 4.6 s

  mutating func callAsFunction(_ x: inout [Float]) {
    let step = RATE / 100
    var i = 0
    while i < x.count {
      let end = min(i + step, x.count)
      var sum: Float = 0
      for j in i..<end { sum += x[j] * x[j] }
      level = max((sum / Float(end - i)).squareRoot(), level * Self.falls)
      let gain = min(Self.most, Self.to / max(level, 1e-5))
      for j in i..<end { x[j] = max(-1, min(1, x[j] * gain)) }
      i = end
    }
  }
}

// One model and what it looks for
final class Finder {
  private let spotter: OpaquePointer
  private var stream: OpaquePointer?

  // name: the files begin with it (hark-a, hark-b). nil: they are not in this app, or the model does not take them
  init?(_ name: String, in folder: URL) {
    func file(_ end: String) -> String { folder.appendingPathComponent("\(name)-\(end)").path }
    struct Look: Decodable { let score: Float, threshold: Float, paths: Int32 }
    guard let words = try? String(contentsOfFile: file("words.txt"), encoding: .utf8), !words.isEmpty,
      let data = FileManager.default.contents(atPath: file("look.json")), let look = try? JSONDecoder().decode(Look.self, from: data) else { return nil }
    let texts = [file("encoder.onnx"), file("decoder.onnx"), file("joiner.onnx"), file("sounds.txt"), "cpu", words].map { (s: String) -> UnsafeMutablePointer<CChar> in strdup(s) }
    defer { texts.forEach { free($0) } }
    var c = SherpaOnnxKeywordSpotterConfig()
    c.feat_config.sample_rate = Int32(RATE)
    c.feat_config.feature_dim = 80
    c.model_config.transducer.encoder = UnsafePointer(texts[0])
    c.model_config.transducer.decoder = UnsafePointer(texts[1])
    c.model_config.transducer.joiner = UnsafePointer(texts[2])
    c.model_config.tokens = UnsafePointer(texts[3])
    c.model_config.provider = UnsafePointer(texts[4])
    c.model_config.num_threads = 1
    c.max_active_paths = look.paths
    c.num_trailing_blanks = 1
    c.keywords_score = look.score
    c.keywords_threshold = look.threshold
    c.keywords_buf = UnsafePointer(texts[5])
    c.keywords_buf_size = Int32(strlen(texts[5]))
    guard let made = SherpaOnnxCreateKeywordSpotter(&c) else { return nil }
    spotter = made
  }

  deinit {
    if let stream { SherpaOnnxDestroyOnlineStream(stream) }
    SherpaOnnxDestroyKeywordSpotter(spotter)
  }

  // A new beginning. A stream that runs for hours grows, and it forgets itself after a silence in the very moment in which he says the call
  func anew() {
    if let stream { SherpaOnnxDestroyOnlineStream(stream) }
    stream = SherpaOnnxCreateKeywordStream(spotter)
  }

  // true: the call is in it
  func hears(_ x: [Float]) -> Bool {
    if stream == nil { anew() }
    guard let stream, !x.isEmpty else { return false }
    SherpaOnnxOnlineStreamAcceptWaveform(stream, Int32(RATE), x, Int32(x.count))
    var found = false
    while SherpaOnnxIsKeywordStreamReady(spotter, stream) == 1 {
      SherpaOnnxDecodeKeywordStream(spotter, stream)
      guard let r = SherpaOnnxGetKeywordResult(spotter, stream) else { continue }
      if let word = r.pointee.keyword, word.pointee != 0 {
        found = true
        SherpaOnnxResetKeywordStream(spotter, stream)
      }
      SherpaOnnxDestroyKeywordResult(r)
    }
    return found
  }
}

// What listens. Everything in here runs on its own queue; the microphone's buffers come from Apple's thread.
final class Hark {
  // what the app hears of it. call: the sound from just before the call up to now, 16 kHz 16 bit mono; what comes behind it follows through `more` until hush()
  var call: ((Data) -> Void)?
  var more: ((Data) -> Void)?

  private let queue = DispatchQueue(label: "phone-sound.hark", qos: .utility)
  private let log = Logger(subsystem: "phone-sound", category: "hark")
  private let wide: Finder, strict: Finder
  private var ring = Ring(seconds: 8), even = Even()
  private var room: Float = 0.002, loudAt = -RATE   // room: how loud the room is by itself; loudAt: when something was louder, in samples
  private var open = false, since = 0               // open: the first model runs; since: for so many samples on this stream
  private var asks: Int?                            // the first model is content: when the second is asked, in samples
  private var calls = false                         // he was heard: his sound goes on to the app
  private var heardAt = -10 * RATE

  static let PRE = RATE / 2, STAYS = 3 * RATE / 2, LONG = 30 * RATE, OVERLAP = 2 * RATE, TAIL = 3 * RATE / 10, AGAIN = 2 * RATE   // in samples
  static let CALL = 12 * RATE / 5                  // so much is heard again by the second model: the longest call, and a little before it

  // where the two models and the words lie: with her sounds, in the app itself. nil: nobody laid them into this one
  static let folder: URL? = Bundle.main.url(forResource: "hark-a-words", withExtension: "txt").map { $0.deletingLastPathComponent() }

  // nil: what it needs does not lie in this app
  init?(folder: URL?) {
    guard let folder, let wide = Finder("hark-a", in: folder), let strict = Finder("hark-b", in: folder) else { return nil }
    self.wide = wide
    self.strict = strict
  }

  func takes(_ x: [Float]) { queue.async { self.hears(x) } }
  // he was heard, and the talk has his microphone now
  func hush() { queue.async { self.calls = false; self.forget() } }
  func forget() { queue.async { self.ring.forget(); self.close(); self.even = Even(); self.heardAt = -10 * RATE; self.loudAt = -RATE; self.asks = nil } }

  // all that it was given is heard (only for the offline test)
  func settled() { queue.sync {} }

  private func close() { open = false; since = 0 }

  private func hears(_ x: [Float]) {
    x.withUnsafeBufferPointer { ring.add($0) }
    if calls { more?(Self.bytes(x)); return }
    let now = ring.count
    if louder(x) { loudAt = now }
    guard now - loudAt < Self.STAYS else { return close() }
    var heard = false
    if !open || since > Self.LONG {                 // something begins to sound, or this stream has run long enough: a new one, and it hears what was just before too
      wide.anew()
      let before = ring.last(open ? Self.OVERLAP : Self.PRE)
      open = true
      since = before.count
      heard = wide.hears(evened(before))
    } else {
      since += x.count
      heard = wide.hears(evened(x))
    }
    if heard, asks == nil, now - heardAt > Self.AGAIN { asks = now + Self.TAIL }
    guard let at = asks, now >= at else { return }
    asks = nil
    strict.anew()
    var last = ring.last(Self.CALL + Self.TAIL), fresh = Even()
    fresh(&last)
    guard strict.hears(last + [Float](repeating: 0, count: 3 * RATE / 5)) else { return log.info("something like the call") }
    heardAt = now
    calls = true
    log.notice("the call")
    call?(Self.bytes(ring.last(Self.CALL + Self.TAIL)))
  }

  private func evened(_ x: [Float]) -> [Float] {
    var y = x
    even(&y)
    return y
  }

  // Louder than the room: twice what it is when nobody speaks. That follows the room slowly upwards and quickly down
  private func louder(_ x: [Float]) -> Bool {
    var sum: Float = 0
    for v in x { sum += v * v }
    let level = (sum / Float(max(1, x.count))).squareRoot()
    room = level < room ? max(1e-5, room * 0.7 + level * 0.3) : min(0.01, room * (1 + 0.02 * Float(x.count) / Float(RATE / 10)))
    return level > 2 * room
  }

  private static func bytes(_ x: [Float]) -> Data {
    var out = [Int16](repeating: 0, count: x.count)
    for i in x.indices { out[i] = Int16(max(-32768, min(32767, x[i] * 32767))) }
    return out.withUnsafeBufferPointer { Data(buffer: $0) }
  }
}
