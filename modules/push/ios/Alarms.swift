// The iPhone's own alarm (AlarmKit, iOS 26.1 and later: before that its alert wants a button that iOS draws by itself since), for a reminder that he asked to be loud: "wake me", "alarm", "don't let me miss it". Apple: an alarm "overrides both a device's focus and silent
// mode". iOS rings it, not this app: also on the locked phone, with the app closed and without a network, until he stops it. Every other reminder is a notice (PhonePushModule.swift).
// iOS asks him once, by itself, whether this app may set alarms. What stands on the screen then is the line of the reminder alone.
// Nothing here knows Expo, so that a small app of its own can try it on a locked phone (modules/push/try).
import CryptoKit
import Foundation
#if canImport(AlarmKit)
import ActivityKit
import AlarmKit
import SwiftUI

// the metadata that an alarm wants by its type: it carries nothing
@available(iOS 26.1, *)
struct NoMore: AlarmMetadata {}
#endif

enum Alarms {
  // a reminder goes by her server's word for it, an alarm by a UUID: always the same one for the same word, so that it can be found, moved and called off
  static func key(_ reminder: String) -> UUID {
    var b = Array(SHA256.hash(data: Data(reminder.utf8)).prefix(16))
    b[6] = (b[6] & 0x0F) | 0x50
    b[8] = (b[8] & 0x3F) | 0x80
    return UUID(uuid: (b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]))
  }

  // yes: he has let this app set alarms. ask: iOS has not asked him yet. no: he said no, or this iPhone has no such alarms
  static var may: String {
    #if canImport(AlarmKit)
    if #available(iOS 26.1, *) {
      switch AlarmManager.shared.authorizationState {
      case .authorized: return "yes"
      case .notDetermined: return "ask"
      default: return "no"
      }
    }
    #endif
    return "no"
  }

  // The alarm of this reminder at this hour, in the place of the one it had. sound: a file of the app, nil: the iPhone's own. false: none is set
  static func set(_ reminder: String, says: String, at: Date, sound: String?) async -> Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.1, *) {
      let all = AlarmManager.shared, id = key(reminder)
      do {
        if all.authorizationState == .notDetermined { _ = try await all.requestAuthorization() }
        guard all.authorizationState == .authorized else { return false }
        try? all.cancel(id: id)
        let shows = AlarmPresentation(alert: AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: says)))
        let looks = AlarmAttributes<NoMore>(presentation: shows, metadata: NoMore(), tintColor: Color(red: 0.22, green: 0.6, blue: 1))
        let rings: AlertConfiguration.AlertSound = sound.map { .named($0) } ?? .default
        _ = try await all.schedule(id: id, configuration: .alarm(schedule: .fixed(at), attributes: looks, sound: rings))
        return true
      } catch {
        return false
      }
    }
    #endif
    return false
  }

  static func never(_ reminders: [String]) {
    #if canImport(AlarmKit)
    if #available(iOS 26.1, *) { reminders.forEach { try? AlarmManager.shared.cancel(id: key($0)) } }
    #endif
  }

  // those of these reminders whose alarm is set and has not rung yet
  static func waiting(_ reminders: [String]) -> [String] {
    #if canImport(AlarmKit)
    if #available(iOS 26.1, *) {
      let set = Set(((try? AlarmManager.shared.alarms) ?? []).filter { $0.state == .scheduled }.map(\.id))
      return reminders.filter { set.contains(key($0)) }
    }
    #endif
    return []
  }
}
