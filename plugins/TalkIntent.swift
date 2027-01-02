// The two presses from outside, as App Intents with an App Shortcut each (unit B5): on the button at the side of an iPhone, in Shortcuts, or said to Siri. The config plugin with-talk-intent.js puts
// this file into the app's own target: "If an app intent can run in the foreground, its code needs to live in your app bundle" (Apple, openAppWhenRun).
// - "Talk" opens the app and marks "a press came" (OutsidePress, modules/outside); the app then does what a tap on Talk does. It starts no sound and no recording.
// - "Talk, phone locked" opens nothing. The phone stays in his pocket, locked, and she listens; the next press ends the talk. Apple lets an app begin to hear behind a locked screen only inside a press
//   of this kind (AudioRecordingIntent), and only with a Live Activity: her card on the lock screen (modules/card), which such a press may lay down (LiveActivityIntent). Where the app's code does not
//   run, or there is no card, it says so.
// The phrases: Apple's guide, App Shortcuts: "You have to include your app name"; each phrase holds the token, so the real name comes from the build.
import AppIntents
import UIKit
internal import PhoneCard      // Expo's generated modules provider imports them as 'internal'; Swift wants one level
internal import PhoneOutside
internal import PhoneSound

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

@available(iOS 18.0, *)
struct TalkLockedIntent: AudioRecordingIntent, LiveActivityIntent {
  static let title: LocalizedStringResource = "Talk, phone locked"
  static let description = IntentDescription("The phone stays locked, and she listens. Press again to end.")
  static let openAppWhenRun = false

  enum Why: Error, CustomLocalizedStringResourceConvertible {
    case closed
    var localizedStringResource: LocalizedStringResource { "Open the app once. Then this works." }
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    let locked = !UIApplication.shared.isProtectedDataAvailable
    if SoundBehind.talks {                                   // they talk: this press ends it
      OutsidePress.came(locked: locked)
      return .result()
    }
    guard OutsidePress.heeded, await HerCard.lies() else { throw Why.closed }
    if await SoundBehind.opens({ OutsidePress.came(locked: locked) }) { return .result() }
    await HerCard.goes()
    throw Why.closed
  }
}

@available(iOS 18.0, *)
struct TalkShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TalkIntent(),
      phrases: ["Talk to \(.applicationName)", "Talk with \(.applicationName)"],
      shortTitle: "Talk",
      systemImageName: "waveform"
    )
    AppShortcut(
      intent: TalkLockedIntent(),
      phrases: ["Talk to \(.applicationName) while locked"],
      shortTitle: "Talk, phone locked",
      systemImageName: "lock.fill"
    )
  }
}
