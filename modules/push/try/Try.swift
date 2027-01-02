// A small app that does one thing: it tries Alarms.swift and a sound of our own on a simulated iPhone, locked, with this app closed (workflow alarm-try). Nothing of it is in the app.
import SwiftUI
import UserNotifications

@main
struct Try: App {
  @State private var says = "begins"

  var body: some Scene {
    WindowGroup {
      VStack(spacing: 28) {
        Text(says)
        Button("Alarm in 40") { Task { says = await Alarms.set("r1", says: "Get up. The train goes at eight.", at: Date().addingTimeInterval(40), sound: "her-loud.wav") ? "alarm set, \(Alarms.may)" : "no alarm, \(Alarms.may)" } }
        Button("Plain in 40") { Task { says = await Alarms.set("r3", says: "Get up. The plain one.", at: Date().addingTimeInterval(40), sound: nil) ? "alarm set, \(Alarms.may)" : "no alarm, \(Alarms.may)" } }
        Button("Far away") { Task { says = await Alarms.set("r2", says: "Made up.", at: Date().addingTimeInterval(9_000), sound: nil) ? "far set" : "no alarm, \(Alarms.may)" } }
        Button("Call off") { Alarms.never(["r2"]); says = "called off" }
        Button("Which") { says = "waiting: \(Alarms.waiting(["r1", "r2"]).joined(separator: " "))." }
        Button("Notice in 30") { Task { says = await notice(30) ? "notice set" : "no notice" } }
      }
      .font(.title2)
    }
  }

  private func notice(_ s: Double) async -> Bool {
    let all = UNUserNotificationCenter.current()
    guard (try? await all.requestAuthorization(options: [.alert, .sound])) == true else { return false }
    let what = UNMutableNotificationContent()
    what.title = "Her"
    what.body = "The bread."
    what.sound = UNNotificationSound(named: UNNotificationSoundName("her-1.wav"))
    return (try? await all.add(UNNotificationRequest(identifier: "n1", content: what, trigger: UNTimeIntervalNotificationTrigger(timeInterval: s, repeats: false)))) != nil
  }
}
