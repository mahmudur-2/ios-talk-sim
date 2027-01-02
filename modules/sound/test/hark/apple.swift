// What Apple's own recogniser on the device writes down for a call from across the room, beside the one that lies in the app (calls.py). On a Mac with macOS 26, started by .github/workflows/hark-apple.yml.
//   swiftc -O -parse-as-library apple.swift -o apple && ./apple <out.json> <words to lean towards, with commas> <folder of 16 kHz sounds, or one long sound> [...]
import AVFoundation
import Foundation
import Speech

@main struct Apple {
  // all that it wrote for one sound, sentence after sentence, each with the second at which it begins
  static func heard(_ file: URL, _ hints: Set<DictationTranscriber.ContentHint>, _ words: [String], _ locale: Locale) async throws -> [(Double, String)] {
    let ear = DictationTranscriber(locale: locale, contentHints: hints, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
    let analyzer = SpeechAnalyzer(modules: [ear])
    if !words.isEmpty {
      let context = AnalysisContext()
      context.contextualStrings = [.general: words]
      try await analyzer.setContext(context)
    }
    let took = Task { () -> [(Double, String)] in
      var all: [(Double, String)] = []
      for try await r in ear.results { all.append((r.range.start.seconds, String(r.text.characters))) }
      return all
    }
    let sound = try AVAudioFile(forReading: file)
    if let last = try await analyzer.analyzeSequence(from: sound) { try await analyzer.finalizeAndFinish(through: last) } else { await analyzer.cancelAndFinishNow() }
    return try await took.value
  }

  static func main() async {
    let a = CommandLine.arguments, out = a[1], words = a[2].split(separator: ",").map(String.init), from = a.dropFirst(3)
    setvbuf(stdout, nil, _IONBF, 0)
    do {
      let all = await DictationTranscriber.supportedLocales, locale = Locale(identifier: "en_US")
      print("apple: the newer one is here: \(SpeechTranscriber.isAvailable); dictation knows \(all.count) languages, this one: \(await DictationTranscriber.supportedLocale(equivalentTo: locale)?.identifier ?? "no"), here already: \(await DictationTranscriber.installedLocales.map(\.identifier))")
      let probe = DictationTranscriber(locale: locale, contentHints: [.farField], transcriptionOptions: [], reportingOptions: [], attributeOptions: [])
      if let asks = try await AssetInventory.assetInstallationRequest(supporting: [probe]) { print("apple: fetches its model"); try await asks.downloadAndInstall() }
      print("apple: its model is \(await AssetInventory.status(forModules: [probe]))")
      let ways: [(String, Set<DictationTranscriber.ContentHint>, [String])] = [("plain", [], []), ("leans", [.shortForm], words), ("leans far", [.farField], words), ("leans far accent", [.farField, .atypicalSpeech], words)]
      var said: [String: [String: [[String]]]] = [:]
      for f in from {
        var folder: ObjCBool = false
        FileManager.default.fileExists(atPath: f, isDirectory: &folder)
        let files = folder.boolValue ? try FileManager.default.contentsOfDirectory(atPath: f).filter { $0.hasSuffix(".wav") }.sorted().map { "\(f)/\($0)" } : [f]
        for (name, hints, leans) in folder.boolValue ? ways : Array(ways.suffix(2)) {
          let began = Date()
          var seconds = 0.0, lines: [String: [[String]]] = [:]
          for p in files {
            let u = URL(fileURLWithPath: p), s = try AVAudioFile(forReading: u)
            seconds += Double(s.length) / s.processingFormat.sampleRate
            do { lines[u.lastPathComponent] = try await heard(u, hints, leans, locale).map { [String(format: "%.1f", $0.0), $0.1] } } catch { lines[u.lastPathComponent] = [["0", "FAILED \(error)"]] }
          }
          said["\((f as NSString).lastPathComponent) · \(name)"] = lines
          print("apple: \((f as NSString).lastPathComponent) · \(name): \(files.count) sounds, \(Int(seconds)) s, heard in \(Int(Date().timeIntervalSince(began))) s")
        }
      }
      try JSONSerialization.data(withJSONObject: said, options: [.sortedKeys]).write(to: URL(fileURLWithPath: out))
    } catch { print("apple: FAILED \(error)"); exit(1) }
  }
}
