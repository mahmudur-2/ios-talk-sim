// The native piece of a press from outside (unit B5), for src/outside/phone.ts. The App Intent "Talk" (plugins/TalkIntent.swift,
// in the app's own target) calls OutsidePress.came(): it marks "a press came" and tells the running app with the event `press`.
// The mark lives in memory only; take() gives it and clears it. Nothing starts here: no sound, no recording.
// The other press, "Talk, phone locked", opens nothing: it calls came(locked:), and the app behind the locked screen takes it up at once (the event `blind`), or nobody does. heeded: the app's code
// runs, and her server knows what a talk on a locked phone is.
import ExpoModulesCore
import Foundation
import os

public enum OutsidePress {
  static let mark = OSAllocatedUnfairLock(initialState: false)
  static let notice = Notification.Name("phone-outside-press")

  // the intent's action
  public static func came() {
    mark.withLock { $0 = true }
    NotificationCenter.default.post(name: notice, object: nil)
  }

  static let heeds = OSAllocatedUnfairLock(initialState: false)
  static let blind = Notification.Name("phone-outside-blind")
  public static var heeded: Bool { heeds.withLock { $0 } }
  public static func came(locked: Bool) { NotificationCenter.default.post(name: blind, object: nil, userInfo: ["locked": locked]) }

  static func take() -> Bool {
    mark.withLock { m in
      let was = m
      m = false
      return was
    }
  }
}

public class PhoneOutsideModule: Module {
  private var observer: NSObjectProtocol?, other: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("PhoneOutside")
    Events("press", "blind")
    Function("take") { () -> Bool in OutsidePress.take() }
    Function("heeds") { (yes: Bool) in OutsidePress.heeds.withLock { $0 = yes } }
    OnCreate {
      self.observer = NotificationCenter.default.addObserver(forName: OutsidePress.notice, object: nil, queue: nil) { [weak self] _ in
        self?.sendEvent("press")
      }
      self.other = NotificationCenter.default.addObserver(forName: OutsidePress.blind, object: nil, queue: nil) { [weak self] note in
        self?.sendEvent("blind", ["locked": note.userInfo?["locked"] as? Bool ?? true])
      }
    }
    OnDestroy {
      OutsidePress.heeds.withLock { $0 = false }
      for o in [self.observer, self.other].compactMap({ $0 }) { NotificationCenter.default.removeObserver(o) }
      self.observer = nil
      self.other = nil
    }
  }
}
