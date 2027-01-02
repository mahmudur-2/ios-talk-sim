// The native piece of a press from outside (unit B5), for src/outside/phone.ts. The App Intent "Talk" (plugins/TalkIntent.swift,
// in the app's own target) calls OutsidePress.came(): it marks "a press came" and tells the running app with the event `press`.
// The mark lives in memory only; take() gives it and clears it. Nothing starts here: no sound, no recording.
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

  static func take() -> Bool {
    mark.withLock { m in
      let was = m
      m = false
      return was
    }
  }
}

public class PhoneOutsideModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("PhoneOutside")
    Events("press")
    Function("take") { () -> Bool in OutsidePress.take() }
    OnCreate {
      self.observer = NotificationCenter.default.addObserver(forName: OutsidePress.notice, object: nil, queue: nil) { [weak self] _ in
        self?.sendEvent("press")
      }
    }
    OnDestroy {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
      self.observer = nil
    }
  }
}
