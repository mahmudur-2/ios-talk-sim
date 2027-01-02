// The App Intent "Talk" and its App Shortcut (unit B5). The config plugin with-talk-intent.js puts this file into the app's own
// target: "If an app intent can run in the foreground, its code needs to live in your app bundle" (Apple, openAppWhenRun).
// The intent opens the app and marks "a press came" (OutsidePress, modules/outside); the app then does what a tap on Talk does.
// It starts no sound and no recording.
// The phrases: Apple's guide, App Shortcuts: "You have to include your app name"; each phrase holds the token, so the real
// name comes from the build. "Each app can include up to 10 App Shortcuts": this app has one.
import AppIntents
internal import PhoneOutside   // Expo's generated modules provider imports it as 'internal'; Swift wants one level

struct TalkIntent: AppIntent {
  static let title: LocalizedStringResource = "Talk"
  static let openAppWhenRun = true   // before iOS 26
#if compiler(>=6.2)
  @available(iOS 26.0, *)
  static var supportedModes: IntentModes { .foreground }
#endif

  func perform() async throws -> some IntentResult {
    OutsidePress.came()
    return .result()
  }
}

@available(iOS 17.0, *)   // the App Shortcut with a short title and a picture: iOS 17
struct TalkShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TalkIntent(),
      phrases: ["Talk to \(.applicationName)", "Talk with \(.applicationName)"],
      shortTitle: "Talk",
      systemImageName: "waveform"
    )
  }
}
