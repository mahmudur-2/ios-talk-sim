// The native piece of APNs push notifications for src/push/phone.ts.
// - PhonePushSubscriber hooks into ExpoAppDelegate (ExpoModulesCore) for APNs device token registration and
//   UNUserNotificationCenterDelegate for foreground presentation and cold-launch/background notification taps.
// - PhonePushModule exposes mayRing(), enable(), disable(), currentToken(), takeOpened() and events ("token", "error", "notice").
// - Nothing prompts the user or contacts APNs until JavaScript explicitly calls enable() (src/push/rings.ts: her server can ring, and this build may).
// - Nothing is sent over the network from here; the raw token goes only to JavaScript, which sends it only to her door.
// - later(), never() and own() are notices that this phone gives by itself at an hour: for them no key of Apple, no server and no net is needed. iOS asks him at the first one.
//   They ring also while the app is open; a tap on one opens the app and does nothing else.
import ExpoModulesCore
import Foundation
import UIKit
import UserNotifications
import os

struct PushNoticePayload: Sendable {
  let id: String
  let title: String
  let body: String
  let tapped: Bool

  func toDictionary() -> [String: Any] {
    return ["id": id, "title": title, "body": body, "tapped": tapped]
  }
}

enum PushBridge {
  private struct PushState: Sendable {
    var token: String?
    var opened: PushNoticePayload?
  }

  private static let enabledKey = "phone-push-enabled"
  private static let state = OSAllocatedUnfairLock(initialState: PushState())
  static let tokenNotification = Notification.Name("phone-push-token")
  static let errorNotification = Notification.Name("phone-push-error")
  static let noticeNotification = Notification.Name("phone-push-notice")

  static func isEnabled() -> Bool {
    UserDefaults.standard.bool(forKey: enabledKey)
  }

  static func setEnabled(_ enabled: Bool) {
    UserDefaults.standard.set(enabled, forKey: enabledKey)
  }

  static func didRegister(token hex: String) {
    guard isEnabled() else { return }
    state.withLock { $0.token = hex }
    NotificationCenter.default.post(name: tokenNotification, object: nil, userInfo: ["token": hex])
  }

  static func didFail(detail: String) {
    guard isEnabled() else { return }
    NotificationCenter.default.post(name: errorNotification, object: nil, userInfo: ["detail": detail])
  }

  static func arrived(_ payload: PushNoticePayload) {
    guard isEnabled() else { return }
    if payload.tapped {
      state.withLock { $0.opened = payload }
    }
    NotificationCenter.default.post(name: noticeNotification, object: nil, userInfo: payload.toDictionary())
  }

  static func currentToken() -> String? {
    state.withLock { $0.token }
  }

  static func clearAll() {
    state.withLock { s in
      s.token = nil
      s.opened = nil
    }
  }

  static func takeOpened() -> [String: Any]? {
    let payload: PushNoticePayload? = state.withLock { s in
      let current = s.opened
      s.opened = nil
      return current
    }
    return payload?.toDictionary()
  }
}

// the notices that this phone gives by itself: each with its hour, in ms, also for a day after it rang
enum OwnNotices {
  private static let key = "phone-push-own"
  private static let lock = NSLock()

  static var all: [String: Double] { UserDefaults.standard.dictionary(forKey: key) as? [String: Double] ?? [:] }

  // by this word her server knows one device of his from another. It is made up here, and says nothing about the phone
  static var device: String {
    lock.withLock {
      if let here = UserDefaults.standard.string(forKey: key + "-device") { return here }
      let new = UUID().uuidString.lowercased()
      UserDefaults.standard.set(new, forKey: key + "-device")
      return new
    }
  }

  static func turn(_ change: (inout [String: Double]) -> Void) {
    lock.withLock {
      let yesterday = (Date().timeIntervalSince1970 - 86_400) * 1000
      var now = all.filter { $0.value > yesterday }
      change(&now)
      UserDefaults.standard.set(now, forKey: key)
    }
  }
}

public final class PhonePushSubscriber: ExpoAppDelegateSubscriber, UNUserNotificationCenterDelegate {
  static weak var shared: PhonePushSubscriber?

  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    Self.shared = self
    if PushBridge.isEnabled() || !OwnNotices.all.isEmpty {
      UNUserNotificationCenter.current().delegate = self
    }
    return true
  }

  public func application(
    _ application: UIApplication,
    didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
  ) {
    guard PushBridge.isEnabled() else { return }
    let hex = deviceToken.map { String(format: "%02x", $0) }.joined()
    PushBridge.didRegister(token: hex)
  }

  public func application(
    _ application: UIApplication,
    didFailToRegisterForRemoteNotificationsWithError error: Error
  ) {
    guard PushBridge.isEnabled() else { return }
    PushBridge.didFail(detail: error.localizedDescription)
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    guard notification.request.trigger is UNPushNotificationTrigger else {
      completionHandler([.banner, .list, .sound])
      return
    }
    guard PushBridge.isEnabled() else {
      completionHandler([])
      return
    }
    let content = notification.request.content
    PushBridge.arrived(PushNoticePayload(
      id: notification.request.identifier,
      title: content.title,
      body: content.body,
      tapped: false
    ))
    completionHandler([.banner, .list, .sound])
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    guard PushBridge.isEnabled(), response.notification.request.trigger is UNPushNotificationTrigger else {
      completionHandler()
      return
    }
    let content = response.notification.request.content
    PushBridge.arrived(PushNoticePayload(
      id: response.notification.request.identifier,
      title: content.title,
      body: content.body,
      tapped: true
    ))
    completionHandler()
  }
}

public class PhonePushModule: Module {
  private var observers: [NSObjectProtocol] = []

  // Always called on the main thread so observers and delegate stay synchronized.
  private func startObserving() {
    guard self.observers.isEmpty else { return }
    let center = NotificationCenter.default
    self.observers = [
      center.addObserver(forName: PushBridge.tokenNotification, object: nil, queue: nil) { [weak self] note in
        guard let token = note.userInfo?["token"] as? String else { return }
        self?.sendEvent("token", ["token": token])
      },
      center.addObserver(forName: PushBridge.errorNotification, object: nil, queue: nil) { [weak self] note in
        guard let detail = note.userInfo?["detail"] as? String else { return }
        self?.sendEvent("error", ["detail": detail])
      },
      center.addObserver(forName: PushBridge.noticeNotification, object: nil, queue: nil) { [weak self] note in
        guard let info = note.userInfo,
              let id = info["id"] as? String,
              let title = info["title"] as? String,
              let body = info["body"] as? String,
              let tapped = info["tapped"] as? Bool else { return }
        self?.sendEvent("notice", ["id": id, "title": title, "body": body, "tapped": tapped])
      },
    ]
  }

  private func stopObserving() {
    let center = NotificationCenter.default
    self.observers.forEach { center.removeObserver($0) }
    self.observers = []
  }

  public func definition() -> ModuleDefinition {
    Name("PhonePush")
    Events("token", "error", "notice")

    // Whether iOS lets this build ring at all: the profile that it is signed with names the right, and lies in the app. The simulator's build has none
    Function("mayRing") { () -> Bool in
      guard let profile = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
        let says = try? Data(contentsOf: profile) else { return false }
      return says.range(of: Data("aps-environment".utf8)) != nil
    }

    AsyncFunction("enable") { (promise: Promise) in
      UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, error in
        if let error = error {
          promise.resolve(["ok": false, "why": "error", "detail": error.localizedDescription])
          return
        }
        guard granted else {
          promise.resolve(["ok": false, "why": "denied", "detail": "Notifications are off for this app. Turn them on in Settings."])
          return
        }
        DispatchQueue.main.async {
          PushBridge.setEnabled(true)
          if let subscriber = PhonePushSubscriber.shared {
            UNUserNotificationCenter.current().delegate = subscriber
          }
          self.startObserving()
          UIApplication.shared.registerForRemoteNotifications()
          promise.resolve(["ok": true])
        }
      }
    }

    Function("disable") {
      PushBridge.setEnabled(false)
      PushBridge.clearAll()
      DispatchQueue.main.async {
        self.stopObserving()
        if let subscriber = PhonePushSubscriber.shared, OwnNotices.all.isEmpty,
           (UNUserNotificationCenter.current().delegate as AnyObject?) === subscriber {
          UNUserNotificationCenter.current().delegate = nil
        }
        UIApplication.shared.unregisterForRemoteNotifications()
      }
    }

    // at: the hour, in ms. true: it rings here, or has rung at that hour. false: this phone never had it in time, or he does not let this app give notices. Under the same id a new one takes the
    // place of the old one
    AsyncFunction("later") { (id: String, title: String, body: String, at: Double, promise: Promise) in
      let center = UNUserNotificationCenter.current(), ahead = at / 1000 - Date().timeIntervalSince1970
      guard ahead > 0 else {
        promise.resolve(OwnNotices.all[id] == at)
        return
      }
      center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
        guard granted else {
          promise.resolve(false)
          return
        }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(ahead, 1), repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger)) { error in
          if error == nil { OwnNotices.turn { $0[id] = at } }
          DispatchQueue.main.async {
            if let subscriber = PhonePushSubscriber.shared { center.delegate = subscriber }
            promise.resolve(error == nil)
          }
        }
      }
    }

    Function("never") { (ids: [String]) in
      let center = UNUserNotificationCenter.current()
      center.removePendingNotificationRequests(withIdentifiers: ids)
      center.removeDeliveredNotifications(withIdentifiers: ids)
      OwnNotices.turn { all in ids.forEach { all[$0] = nil } }
    }

    // may: he has let this app give notices. waiting: those that iOS holds and has not given yet. shown: those of the last day whose hour is over, and that iOS has given: none while he lets this app give no notices
    AsyncFunction("own") { (promise: Promise) in
      let center = UNUserNotificationCenter.current()
      center.getNotificationSettings { his in
        let sees = his.authorizationStatus == .authorized && (his.alertSetting == .enabled || his.lockScreenSetting == .enabled || his.notificationCenterSetting == .enabled)
        center.getPendingNotificationRequests { all in
          let waiting = Set(all.map { $0.identifier }), now = Date().timeIntervalSince1970 * 1000
          let shown = OwnNotices.all.filter { $0.value <= now && $0.value > now - 86_400_000 && !waiting.contains($0.key) }.keys
          promise.resolve(["device": OwnNotices.device, "may": his.authorizationStatus == .authorized, "waiting": Array(waiting), "shown": sees ? Array(shown) : []] as [String: Any])
        }
      }
    }

    Function("currentToken") { () -> String? in
      PushBridge.currentToken()
    }

    Function("takeOpened") { () -> [String: Any]? in
      PushBridge.takeOpened()
    }

    OnCreate {
      DispatchQueue.main.async {
        if PushBridge.isEnabled() {
          self.startObserving()
        }
      }
    }

    OnDestroy {
      DispatchQueue.main.async {
        self.stopObserving()
      }
    }
  }
}
