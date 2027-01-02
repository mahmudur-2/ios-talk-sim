// Which program the app starts with: the one that came with the install, or a newer one that came from her own server and was signed on his PC.
// - Only the program of the screens, never the app itself: what the app may do on his phone stands in the install, and an install is his.
// - A newer one counts only whole: its paper bears the signature, every file has the length and the sum that the paper says, and it is made for the native part of this install.
// - It changes over only at a fresh start. Each new one has two starts to reach its first screen (well()); then it is thrown out and never taken again. The last one that stood
//   stays on the phone, and the one of the install cannot be lost. So the way back needs no net, no server and no PC.
// - One that stood and falls twice in a day goes back as well, and so does one that he starts anew three times in three minutes on its first day: he sees something that we do not.
// Foundation and CryptoKit alone: a Mac tries all of it without a phone (modules/renew/test/main.swift).
import CryptoKit
import Foundation

final class Versions: @unchecked Sendable {
  struct Paper: Codable {                  // what the signature is on
    struct Piece: Codable { let path: String; let size: Int; let sum: String }
    let id: String
    let made: Double                       // ms since 1970
    let fits: String                       // the native part that it was made for (plugins/fits.js)
    let says: String                       // what is new in it, in one sentence
    let files: [Piece]
  }
  struct One: Codable, Equatable { let id: String; let made: Double; let fits: String; let says: String }
  private struct Signed: Codable { let paper: String; let by: String }          // now.json: both in base64
  private struct Kept: Codable {
    var now: One?                          // the last one that stood; nil: the one of the install
    var since: Double?                     // since when, in ms
    var before: One?                       // the one that stood before it
    var next: One?                         // here and whole, and has not stood yet
    var tries = 0                          // the starts of `next`
    var falls: [Double] = []               // when `now` fell
    var starts: [Double] = []              // the fresh starts of `now` in the last three minutes
    var bad: [String] = []                 // thrown out, and never taken again
    var off = false                        // he has turned it off
  }
  typealias Get = @Sendable (_ url: String, _ keys: [String: String], _ seconds: Double) async -> (Data, Int)?

  private let home: URL, own: URL, made: Double, fits: String, key: Data, get: Get
  private let lock = NSLock(), fm = FileManager.default
  private var kept = Kept(), runs: One?, started = false, looking = false
  private var goes = false                 // it fell, and the app is on its way to the one that stood

  // home: the folder for what comes; own: where the install has its program; made, fits: of the install; key: the public half of the key on his PC
  init(home: URL, own: URL, made: Double, fits: String, key: Data, get: @escaping Get) {
    self.home = home; self.own = own; self.made = made; self.fits = fits; self.key = key; self.get = get
  }

  // ---- at a start
  // the program of this start; nil: the one of the install. React Native asks more than once in a start and gets the same answer
  func start(_ time: Double = Date().timeIntervalSince1970) -> URL? {
    lock.withLock {
      goes = false
      if !started { started = true; read(); choose(time) }
      return runs.map(file)
    }
  }

  // it has a program of its own here that has not reached its first screen yet
  var waits: Bool { lock.withLock { runs != nil && runs == kept.next } }
  // it runs one that came, not the one of the install
  var fetched: Bool { lock.withLock { runs != nil } }

  // the first screen is there
  func well(_ time: Double = Date().timeIntervalSince1970) {
    lock.withLock {
      guard let next = kept.next, runs == next else { return }
      kept.before = kept.now; kept.now = next; kept.since = time * 1000; kept.next = nil
      kept.tries = 0; kept.falls = []; kept.starts = []
      _ = save()
      let stays = Set([kept.now, kept.before].compactMap { $0?.id } + ["part", "state.json"])
      for name in (try? fm.contentsOfDirectory(atPath: home.path)) ?? [] where !stays.contains(name) { try? fm.removeItem(at: home.appendingPathComponent(name)) }
    }
  }

  // the program fell, or it showed nothing. usual: it is the one of the install, and everything goes as with any app. on: start() now names the one to go on with. already: the app is on its
  // way there, and until start() is asked again all that is heard is still of the one that fell
  enum Fall { case usual, on, already }
  func fell(_ time: Double = Date().timeIntervalSince1970) -> Fall {
    lock.withLock {
      if goes { return .already }
      guard let it = runs else { return .usual }
      if it == kept.next {
        if kept.tries >= 2 { throwsOut(it); kept.next = nil; kept.tries = 0 }     // else it has one more try, at the next fresh start
      } else {
        kept.falls = kept.falls.filter { time - $0 < 86_400 } + [time]
        if kept.falls.count >= 2 { back() }
      }
      runs = kept.now
      goes = true
      _ = save()
      return .on
    }
  }

  // his switch. Off: from the next fresh start on it is the program of the install again, and nothing is asked for
  func turn(on: Bool) {
    lock.withLock { kept.off = !on; _ = save() }
  }

  func facts() -> [String: Any] {
    lock.withLock {
      var it: [String: Any] = ["on": !kept.off, "fits": fits]
      if let runs { it["id"] = runs.id; it["says"] = runs.says; it["since"] = runs == kept.now ? kept.since ?? 0 : 0 }
      if let next = kept.next, next != runs { it["next"] = next.id }
      return it
    }
  }

  private func choose(_ time: Double) {
    runs = nil
    guard kept.now != nil || kept.next != nil else { return }                     // nothing ever came: nothing to note
    // an install is newer than what came before it, or its native part is another one
    if !usable(kept.next) { kept.next = nil; kept.tries = 0 }
    if !usable(kept.before) { kept.before = nil }
    if !usable(kept.now) { kept.now = kept.before; kept.before = nil; kept.falls = [] }
    kept.falls = kept.falls.filter { time - $0 < 86_400 }
    if kept.tries >= 2, let next = kept.next { throwsOut(next); kept.next = nil; kept.tries = 0 }
    kept.starts = kept.next == nil ? kept.starts.filter { time - $0 < 180 } + [time] : []      // a start that tries a newer one says nothing about this one
    let young = time * 1000 - (kept.since ?? 0) < 86_400_000                      // later on he starts it anew for other reasons: her server does not answer, say
    if kept.falls.count >= 2 || (young && kept.starts.count >= 3) { back(); kept.starts = [] }
    if !kept.off, kept.next != nil { kept.tries += 1 }
    guard save(), !kept.off else { return }                                       // a try that cannot be noted is none
    runs = kept.next ?? kept.now
  }

  private func back() {
    guard let now = kept.now else { return }
    throwsOut(now)
    kept.now = kept.before; kept.since = nil; kept.before = nil; kept.falls = []
  }

  private func throwsOut(_ v: One) { kept.bad = Array(kept.bad.suffix(40)) + [v.id] }

  private func usable(_ v: One?) -> Bool {
    guard let v else { return true }
    return v.fits == fits && v.made > made && !kept.bad.contains(v.id) && fm.fileExists(atPath: file(v).path)
  }

  private func file(_ v: One) -> URL { home.appendingPathComponent(v.id).appendingPathComponent("main.jsbundle") }

  private func read() {
    guard let data = try? Data(contentsOf: home.appendingPathComponent("state.json")) else { return }
    kept = (try? JSONDecoder().decode(Kept.self, from: data)) ?? Kept()
  }

  private func save() -> Bool {
    do {
      try fm.createDirectory(at: home, withIntermediateDirectories: true)
      try JSONEncoder().encode(kept).write(to: home.appendingPathComponent("state.json"), options: .atomic)
      return true
    } catch { return false }
  }

  // ---- what comes from her server. door: her address; keys: the two headers that open it. Says what became of it, in a word
  func look(door: String, keys: [String: String]) async -> String {
    guard lock.withLock({ () -> Bool in if looking { return false }; looking = true; return true }) else { return "looking" }
    defer { lock.withLock { looking = false } }
    guard lock.withLock({ !kept.off }) else { return "off" }
    guard let (data, code) = await get("\(door)/companion/app/now", keys, 30) else { return "away" }
    guard code == 200 else { return code == 404 ? "none" : "away" }
    guard let signed = try? JSONDecoder().decode(Signed.self, from: data), let text = Data(base64Encoded: signed.paper), let by = Data(base64Encoded: signed.by),
          let public_ = try? Curve25519.Signing.PublicKey(rawRepresentation: key), public_.isValidSignature(by, for: text),
          let paper = try? JSONDecoder().decode(Paper.self, from: text), Self.plain(paper.id), paper.files.contains(where: { $0.path == "main.jsbundle" }),
          paper.files.allSatisfy({ $0.path.split(separator: "/", omittingEmptySubsequences: false).allSatisfy { Self.plain(String($0)) } }) else { return "unsigned" }
    guard paper.fits == fits else { return "unfit" }
    let have = lock.withLock { () -> [One?]? in
      paper.made > max(made, kept.now?.made ?? 0, kept.next?.made ?? 0) && !kept.bad.contains(paper.id) ? [runs, kept.now, kept.next] : nil
    }
    guard let have else { return "same" }
    let part = home.appendingPathComponent("part"), places = [own] + have.compactMap { $0.map { home.appendingPathComponent($0.id) } }
    do {
      for f in paper.files {
        let to = part.appendingPathComponent(f.path)
        if Self.sum(to) == f.sum { continue }                                     // from a look that broke off
        try fm.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? fm.removeItem(at: to)
        if let here = places.map({ $0.appendingPathComponent(f.path) }).first(where: { Self.sum($0) == f.sum }) { try fm.copyItem(at: here, to: to); continue }
        guard let (bytes, code) = await get("\(door)/companion/app/\(f.sum)", keys, 300), code == 200 else { return "away" }
        guard bytes.count == f.size, Self.sum(of: bytes) == f.sum else { return "torn" }
        try bytes.write(to: to, options: .atomic)
      }
      let whole = home.appendingPathComponent(paper.id)
      try? fm.removeItem(at: whole)
      try fm.moveItem(at: part, to: whole)
      var out = home, v = URLResourceValues()
      v.isExcludedFromBackup = true
      try? out.setResourceValues(v)
    } catch { return "room" }                                                     // the phone took no file
    let one = One(id: paper.id, made: paper.made, fits: paper.fits, says: paper.says)
    return lock.withLock {
      if kept.next != nil, kept.next == runs { return "same" }                    // the one that runs has not stood yet: it keeps its place, and the next look brings this one again
      kept.next = one; kept.tries = 0
      return save() ? "took" : "room"
    }
  }

  private static func plain(_ s: String) -> Bool { s.range(of: "^[A-Za-z0-9_@+-][A-Za-z0-9_@+.-]*$", options: .regularExpression) != nil }
  private static func sum(of data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }
  private static func sum(_ file: URL) -> String? { (try? Data(contentsOf: file, options: .mappedIfSafe)).map { sum(of: $0) } }
}
