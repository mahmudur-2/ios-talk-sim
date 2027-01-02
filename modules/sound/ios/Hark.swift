// Hears one call on the phone itself ("Hey" and her name), for as long as he lets it (PhoneSoundModule.swift owns it, src/sound/hark.ts decides when). Nothing that it hears is written anywhere, and
// nothing leaves the phone: the last seconds lie in memory, and only when the call was heard do they go the way of his own sound, so that no word behind the name is lost.
// - Its engine has no voice processing and takes the phone's own microphone, and the music of other apps goes on.
// - A ready-made recogniser of English reads along (k2-fsa/sherpa-onnx, on the phone's own processor). It was made for no name: what it writes for the call, in the several ways in which it mishears it,
//   lies in the app as a text (hark-call.txt), laid in with the recogniser where the app is signed. Without these files there is no such ear. The small finders of names that the same makers have
//   heard one of 48 voices from across a room, this one most of them (Jan 2). It can lean towards a few words (hark-leans.txt, hark-pieces.txt), and then writes the call right half as often again.
// - It may be content too easily: what she then hears goes to her own ear at home, and where that one does not find her name in the first words, the talk is over before she says a word (talk.ts).
// - Evened: a voice across the room is made as loud as one beside the phone.
// - In a quiet room nothing runs: it waits until something is louder than the room, and then hears the half second before it too.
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

// Reads along, and knows what the call looks like when it is written down
final class Reader {
  private let reader: OpaquePointer, looks: [NSRegularExpression]
  private var stream: OpaquePointer?

  // nil: the files are not in this app, or the recogniser does not take them
  init?(in folder: URL) {
    func file(_ end: String) -> String { folder.appendingPathComponent("hark-\(end)").path }
    let needs = ["encoder.onnx", "decoder.onnx", "joiner.onnx", "sounds.txt"].map(file)
    guard let call = try? String(contentsOfFile: file("call.txt"), encoding: .utf8), needs.allSatisfy(FileManager.default.fileExists) else { return nil }
    let lines = call.split(whereSeparator: \.isNewline).map(String.init), mark = "# leans "
    looks = lines.filter { !$0.hasPrefix("#") }.compactMap { try? NSRegularExpression(pattern: $0) }
    // how much it leans stands in the call's file: "# leans 3". Without that line, or without the two files, it does not
    let more = ["leans.txt", "pieces.txt"].map(file), much = lines.first { $0.hasPrefix(mark) }.flatMap { Float($0.dropFirst(mark.count)) } ?? 0
    let leans = much > 0 && more.allSatisfy(FileManager.default.fileExists)
    let texts = (needs + ["cpu", leans ? "modified_beam_search" : "greedy_search", "bpe"] + more).map { (s: String) -> UnsafeMutablePointer<CChar> in strdup(s) }
    defer { texts.forEach { free($0) } }
    var c = SherpaOnnxOnlineRecognizerConfig()
    c.feat_config.sample_rate = Int32(RATE)
    c.feat_config.feature_dim = 80
    c.model_config.transducer.encoder = UnsafePointer(texts[0])
    c.model_config.transducer.decoder = UnsafePointer(texts[1])
    c.model_config.transducer.joiner = UnsafePointer(texts[2])
    c.model_config.tokens = UnsafePointer(texts[3])
    c.model_config.provider = UnsafePointer(texts[4])
    c.model_config.num_threads = 1
    c.decoding_method = UnsafePointer(texts[5])
    c.max_active_paths = 4
    if leans {
      c.model_config.modeling_unit = UnsafePointer(texts[6])
      c.hotwords_file = UnsafePointer(texts[7])
      c.hotwords_score = much
      c.model_config.bpe_vocab = UnsafePointer(texts[8])
    }
    c.enable_endpoint = 1                           // a pause begins a new line
    c.rule1_min_trailing_silence = 1.2
    c.rule2_min_trailing_silence = 0.8
    c.rule3_min_utterance_length = 20
    guard !looks.isEmpty, let made = SherpaOnnxCreateOnlineRecognizer(&c) else { return nil }
    reader = made
  }

  deinit {
    if let stream { SherpaOnnxDestroyOnlineStream(stream) }
    SherpaOnnxDestroyOnlineRecognizer(reader)
  }

  func anew() {
    if let stream { SherpaOnnxDestroyOnlineStream(stream) }
    stream = SherpaOnnxCreateOnlineStream(reader)
  }

  // the words since the last pause, as they stand now. ends: the pause is there, and the next words begin a new line
  func reads(_ x: [Float]) -> (words: String, ends: Bool) {
    if stream == nil { anew() }
    guard let stream, !x.isEmpty else { return ("", false) }
    SherpaOnnxOnlineStreamAcceptWaveform(stream, Int32(RATE), x, Int32(x.count))
    while SherpaOnnxIsOnlineStreamReady(reader, stream) == 1 { SherpaOnnxDecodeOnlineStream(reader, stream) }
    guard let r = SherpaOnnxGetOnlineStreamResult(reader, stream) else { return ("", false) }
    defer { SherpaOnnxDestroyOnlineRecognizerResult(r) }
    let words = r.pointee.text.map { String(cString: $0) } ?? "", ends = SherpaOnnxOnlineStreamIsEndpoint(reader, stream) == 1
    if ends { SherpaOnnxOnlineStreamReset(reader, stream) }
    return (words.trimmingCharacters(in: .whitespaces), ends)
  }

  func isCall(_ words: String) -> Bool {
    !words.isEmpty && looks.contains { $0.firstMatch(in: words, range: NSRange(words.startIndex..., in: words)) != nil }
  }
}

// What listens. Everything in here runs on its own queue; the microphone's buffers come from Apple's thread.
final class Hark {
  // what the app hears of it. call: the sound from just before the call up to now, 16 kHz 16 bit mono; what comes behind it follows through `more` until hush()
  var call: ((Data) -> Void)?
  var more: ((Data) -> Void)?

  private let queue = DispatchQueue(label: "phone-sound.hark", qos: .utility)
  private let log = Logger(subsystem: "phone-sound", category: "hark")
  private let reader: Reader
  private var ring = Ring(seconds: 8), even = Even()
  private var room: Float = 0.002, loudAt = -RATE   // room: how loud the room is by itself; loudAt: when something was louder, in samples
  private var open = false                          // it reads
  private var line = ""                             // the line that looked like the call, as it stood last
  private var asks: Int?                            // ... and when it is looked at once more, in samples: a name that is still being said may become another word
  private var calls = false                         // he was heard: his sound goes on to the app
  private var heardAt = -10 * RATE

  static let PRE = RATE / 2, STAYS = 3 * RATE / 2, TAIL = 3 * RATE / 10, AGAIN = 2 * RATE   // in samples
  static let CALL = 12 * RATE / 5                   // so much of the sound goes with the call: the longest one, and a little before it

  // where the recogniser and the call lie: with her sounds, in the app itself. nil: nobody laid them into this one
  static let folder: URL? = Bundle.main.url(forResource: "hark-call", withExtension: "txt").map { $0.deletingLastPathComponent() }

  // nil: what it needs does not lie in this app
  init?(folder: URL?) {
    guard let folder, let reader = Reader(in: folder) else { return nil }
    self.reader = reader
  }

  func takes(_ x: [Float]) { queue.async { self.hears(x) } }
  // he was heard, and the talk has his microphone now
  func hush() { queue.async { self.calls = false; self.forget() } }
  func forget() { queue.async { self.ring.forget(); self.close(); self.even = Even(); self.heardAt = -10 * RATE; self.loudAt = -RATE; self.asks = nil } }

  // all that it was given is heard (only for the offline test)
  func settled() { queue.sync {} }

  private func close() { open = false }

  private func hears(_ x: [Float]) {
    x.withUnsafeBufferPointer { ring.add($0) }
    if calls { more?(Self.bytes(x)); return }
    let now = ring.count
    if louder(x) { loudAt = now }
    guard now - loudAt < Self.STAYS else { return close() }
    var x = x
    if !open {                                      // something begins to sound: a new line, and it reads what was just before too
      reader.anew()
      open = true
      x = ring.last(Self.PRE)
    }
    let said = reader.reads(evened(x))
    if reader.isCall(said.words) || (asks != nil && !said.words.isEmpty) { line = said.words }
    if asks == nil, now - heardAt > Self.AGAIN, reader.isCall(said.words) { asks = now + (said.ends ? 0 : Self.TAIL) }
    guard let at = asks, now >= at || said.ends else { return }
    asks = nil
    guard reader.isCall(line) else { return log.info("something like the call") }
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
