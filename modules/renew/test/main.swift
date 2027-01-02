// The offline test of the choice between the program of the install and a newer one (../ios/Versions.swift): on a Mac, with a made-up key, a made-up server and no phone.
// Every check prints "renew ok: ..." or "renew FAIL: ..."; the last line is "renew: PASS" when all of them held.
import CryptoKit
import Foundation

var red = 0
func check(_ what: String, _ ok: Bool) { print("renew \(ok ? "ok" : "FAIL"): \(what)"); if !ok { red += 1 } }

let fm = FileManager.default, root = fm.temporaryDirectory.appendingPathComponent("renew-\(UUID().uuidString)")
let his = Curve25519.Signing.PrivateKey(), other = Curve25519.Signing.PrivateKey()
func sum(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }
func sum(_ s: String) -> String { sum(Data(s.utf8)) }

// her server: what lies there now. asked: how often each address was asked for; shown: the headers that came with it; cut: the one where the line breaks off
final class Door: @unchecked Sendable {
  var files: [String: Data] = [:], asked: [String: Int] = [:], shown: [String: String] = [:], cut: String?
  func get(_ url: String, _ headers: [String: String]) async -> (Data, Int)? {
    let name = String(url.dropFirst("https://her.door/companion/app/".count))
    asked[name, default: 0] += 1; shown = headers
    if name == cut { return nil }
    return files[name].map { ($0, 200) } ?? (Data(), 404)
  }
  // a newer program lies there, signed. bends: a word of the paper is changed after that
  func lays(_ id: String, made: Double, says: String = "New.", fits: String = "native-1", files all: [String: String], by signer: Curve25519.Signing.PrivateKey = his, bends: Bool = false) {
    let pieces = all.sorted { $0.key < $1.key }.map { ["path": $0.key, "size": $0.value.utf8.count, "sum": sum($0.value)] as [String: Any] }
    var paper = try! JSONSerialization.data(withJSONObject: ["id": id, "made": made, "fits": fits, "says": says, "files": pieces] as [String: Any])
    let sign = try! signer.signature(for: paper)
    if bends { paper = Data(String(decoding: paper, as: UTF8.self).replacingOccurrences(of: says, with: "Bad.").utf8) }
    files = [:]
    for (_, v) in all { files[sum(v)] = Data(v.utf8) }
    files["now"] = try! JSONSerialization.data(withJSONObject: ["paper": paper.base64EncodedString(), "by": sign.base64EncodedString()])
  }
}

// one phone. Each fresh start of the app is a new Versions on the same folder
final class Phone {
  let home: URL, own: URL, door = Door()
  init(_ name: String) {
    home = root.appendingPathComponent(name).appendingPathComponent("renew"); own = root.appendingPathComponent(name).appendingPathComponent("app")
    try! fm.createDirectory(at: own.appendingPathComponent("assets"), withIntermediateDirectories: true)
    try! Data("the install's".utf8).write(to: own.appendingPathComponent("main.jsbundle"))
    try! Data("a letter".utf8).write(to: own.appendingPathComponent("assets/letter.ttf"))
  }
  func opens(made: Double = 1000, fits: String = "native-1") -> Versions {
    let door = self.door
    return Versions(home: home, own: own, made: made, fits: fits, key: his.publicKey.rawRepresentation, get: { url, headers, _ in await door.get(url, headers) })
  }
  func runs(_ v: Versions, _ at: Double) -> String { v.start(at).map { (try? String(contentsOf: $0, encoding: .utf8)) ?? "nothing" } ?? "the install's" }
  func has(_ path: String) -> Bool { fm.fileExists(atPath: home.appendingPathComponent(path).path) }
}
let her = "https://her.door", both = ["first": "1", "second": "2"]

func whole() async {
  let p = Phone("whole"); var v = p.opens()
  check("nothing ever came: the program of the install, and nothing is written", p.runs(v, 0) == "the install's" && !p.has(""))
  check("no newer one there", await v.look(door: her, keys: both) == "none")
  p.door.lays("a1", made: 2000, says: "Pictures open.", files: ["main.jsbundle": "program a", "assets/letter.ttf": "a letter", "assets/new.png": "a picture"])
  check("a newer one is taken, by the two headers of the door", await v.look(door: her, keys: both) == "took" && p.door.shown == both)
  check("what the install has already is not asked for", p.door.asked[sum("a letter")] == nil && p.has("a1/assets/letter.ttf"))
  check("it does not change over while the app runs", p.runs(v, 10) == "the install's" && !v.waits)
  check("asked once more, it is not fetched again", await v.look(door: her, keys: both) == "same")
  v = p.opens()
  check("a fresh start runs it", p.runs(v, 1000) == "program a" && v.waits && v.fetched)
  v.well(1002)
  check("its first screen is there: it stands", !v.waits && v.facts()["says"] as? String == "Pictures open." && v.facts()["since"] as? Double == 1_002_000)
  v = p.opens()
  check("the next start runs it again", p.runs(v, 5000) == "program a" && !v.waits)
  v.turn(on: false)
  check("his switch off: what runs goes on", p.runs(v, 5001) == "program a")
  check("off: no question leaves the phone", await v.look(door: her, keys: both) == "off")
  v = p.opens()
  check("off: the next fresh start runs the program of the install", p.runs(v, 9000) == "the install's" && v.facts()["on"] as? Bool == false)
  v.turn(on: true); v = p.opens()
  check("on again: the newer one is back", p.runs(v, 12_000) == "program a")
  v = p.opens(made: 3000)
  check("a new install is newer than what came before it", p.runs(v, 15_000) == "the install's")
}

func refused() async {
  let p = Phone("refused"), v = p.opens(); _ = v.start(0)
  p.door.lays("b1", made: 2000, files: ["main.jsbundle": "program b"], by: other)
  check("signed by another key: not taken", await v.look(door: her, keys: both) == "unsigned")
  p.door.lays("b1", made: 2000, files: ["main.jsbundle": "program b"], bends: true)
  check("one word changed after the signature: not taken", await v.look(door: her, keys: both) == "unsigned")
  p.door.lays("b1", made: 2000, files: ["main.jsbundle": "program b"])
  p.door.files[sum("program b")] = Data("program c".utf8)
  check("a file whose sum is not the one on the paper: not taken", await v.look(door: her, keys: both) == "torn")
  p.door.lays("b1", made: 2000, fits: "native-2", files: ["main.jsbundle": "program b"])
  check("made for another native part: not taken", await v.look(door: her, keys: both) == "unfit")
  p.door.lays("b1", made: 900, files: ["main.jsbundle": "program b"])
  check("older than the install: not taken", await v.look(door: her, keys: both) == "same")
  p.door.lays("b1", made: 2000, files: ["main.jsbundle": "program b", "../out.js": "x"])
  check("a file that would lie outside of its folder: not taken", await v.look(door: her, keys: both) == "unsigned")
  p.door.lays("../b", made: 2000, files: ["main.jsbundle": "program b"])
  check("a name that would lead outside: not taken", await v.look(door: her, keys: both) == "unsigned")
  p.door.files["now"] = Data("<html>log in</html>".utf8)
  check("a page in the place of the paper: not taken", await v.look(door: her, keys: both) == "unsigned")
  check("after all that the next start runs the install", p.runs(p.opens(), 100) == "the install's")
  p.door.lays("b2", made: 2000, files: ["assets/z.png": "a picture", "main.jsbundle": "program b"])
  p.door.cut = sum("program b")
  check("the line broke off in the middle: not taken", await v.look(door: her, keys: both) == "away" && p.runs(p.opens(), 400) == "the install's")
  p.door.cut = nil
  check("the next look goes on where it stopped", await v.look(door: her, keys: both) == "took" && p.door.asked[sum("a picture")] == 1)
}

func back() async {
  let p = Phone("back"); var v = p.opens(); _ = v.start(0)
  p.door.lays("c1", made: 2000, files: ["main.jsbundle": "program c1"]); _ = await v.look(door: her, keys: both)
  v = p.opens(); _ = v.start(1000); v.well(1001)
  p.door.lays("c2", made: 3000, files: ["main.jsbundle": "program c2"]); _ = await v.look(door: her, keys: both)
  v = p.opens()
  check("a newer one has its try", p.runs(v, 2000) == "program c2")
  check("it falls before its first screen: in the same start the app goes on with the one that stood", v.fell(2001) == .on && p.runs(v, 2002) == "program c1" && !v.waits)
  v = p.opens()
  check("it has one more try", p.runs(v, 3000) == "program c2")
  // this time the app is gone without a word
  v = p.opens()
  check("no first screen twice: thrown out, and the one that stood runs", p.runs(v, 4000) == "program c1")
  check("and it is never taken again", await v.look(door: her, keys: both) == "same")
  check("one that stood and falls goes on with itself", v.fell(4010) == .on)
  check("what else is heard of it on the way down is no second fall", v.fell(4010.1) == .already && p.runs(v, 4011) == "program c1")
  check("twice in a day: back to the one before, here the install", v.fell(5000) == .on && p.runs(v, 5001) == "the install's")
  check("the program of the install falls as any app does", v.fell(5002) == .usual)
  p.door.lays("c3", made: 4000, files: ["main.jsbundle": "program c3"])
  check("a later one is welcome", await v.look(door: her, keys: both) == "took")
  v = p.opens(); _ = v.start(6000); v.well(6001)
  v = p.opens(); _ = v.start(6030); v = p.opens()
  check("two fresh starts in a row are nothing", p.runs(v, 6060) == "program c3")
  v = p.opens()
  check("the third in three minutes on its first day: he sees something that we do not, so back", p.runs(v, 6090) == "the install's")
  p.door.lays("c4", made: 5000, files: ["main.jsbundle": "program c4"]); _ = await v.look(door: her, keys: both)
  v = p.opens(); _ = v.start(9000); v.well(9001)
  for at in [200_000.0, 200_030, 200_060, 200_090] { v = p.opens(); _ = v.start(at) }
  check("on a later day he may start it anew as often as he likes", p.runs(v, 200_091) == "program c4")
  try! fm.removeItem(at: p.home.appendingPathComponent("c4/main.jsbundle"))
  check("its file is gone: the install runs", p.runs(p.opens(), 300_000) == "the install's")
  try! Data("{".utf8).write(to: p.home.appendingPathComponent("state.json"))
  check("the phone's own note is broken: the install runs", p.runs(p.opens(), 300_400) == "the install's")
}

let done = DispatchSemaphore(value: 0)
Task.detached { await whole(); await refused(); await back(); done.signal() }
done.wait()
try? fm.removeItem(at: root)
print(red == 0 ? "renew: PASS" : "renew: \(red) FAIL")
exit(red == 0 ? 0 : 1)
