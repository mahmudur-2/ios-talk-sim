// Two doors of the iPhone that only he can open (src/phone/hand.ts). No screen asks for them by itself.
// - day: what stands in his calendar between two hours. iOS asks him once, at his first question; nothing is written there, and nothing is kept here.
// - write: Apple's own sheet of Messages with her words in it. He reads it, changes it and sends it himself; the app only hears whether he did.
import EventKit
import ExpoModulesCore
import MessageUI
import UIKit

private final class Draft: NSObject, MFMessageComposeViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
  private var done: ((String) -> Void)?
  init(done: @escaping (String) -> Void) { self.done = done }

  private func over(_ how: String) {
    done?(how)
    done = nil
  }

  func messageComposeViewController(_ sheet: MFMessageComposeViewController, didFinishWith result: MessageComposeResult) {
    sheet.dismiss(animated: true)
    over(result == .sent ? "sent" : result == .failed ? "failed" : "left")
  }

  func presentationControllerDidDismiss(_ sheet: UIPresentationController) { over("left") }
}

public class PhoneHandModule: Module {
  private let store = EKEventStore()
  private let queue = DispatchQueue(label: "phone-hand", qos: .userInitiated)
  private var draft: Draft?
  static let MOST = 200

  public func definition() -> ModuleDefinition {
    Name("PhoneHand")

    // what he has answered: yes, no, or ask (he was never asked)
    Function("sees") { () -> String in Self.sees() }

    // from, to: ms since 1970
    AsyncFunction("day") { (from: Double, to: Double, promise: Promise) in
      guard #available(iOS 17.0, *), from < to else { return promise.resolve(["may": false]) }
      self.store.requestFullAccessToEvents { yes, _ in
        guard yes else { return promise.resolve(["may": false]) }
        self.queue.async {
          let at = { (ms: Double) in Date(timeIntervalSince1970: ms / 1000) }
          let all = self.store.events(matching: self.store.predicateForEvents(withStart: at(from), end: at(to), calendars: nil)).sorted { $0.startDate < $1.startDate }
          promise.resolve(["may": true, "more": all.count > Self.MOST, "all": all.prefix(Self.MOST).map { e -> [String: Any] in
            var x: [String: Any] = ["what": e.title ?? "", "from": e.startDate.timeIntervalSince1970 * 1000, "to": e.endDate.timeIntervalSince1970 * 1000, "whole": e.isAllDay, "of": e.calendar?.title ?? ""]
            if let place = e.location, !place.isEmpty { x["where"] = place }
            if e.status == .canceled { x["off"] = true }
            return x
          }])
        }
      }
    }

    // to: numbers or addresses, as he has them; none: he picks somebody there. sent, left, failed; none: this phone sends no messages, or no screen of ours is in front
    AsyncFunction("write") { (to: [String], text: String, promise: Promise) in
      guard MFMessageComposeViewController.canSendText(), self.draft == nil, let front = self.appContext?.utilities?.currentViewController() else { return promise.resolve("none") }
      let sheet = MFMessageComposeViewController(), draft = Draft { [weak self] how in
        self?.draft = nil
        promise.resolve(how)
      }
      self.draft = draft
      sheet.recipients = to
      sheet.body = text
      sheet.messageComposeDelegate = draft
      sheet.presentationController?.delegate = draft
      front.present(sheet, animated: true)
    }.runOnQueue(.main)
  }

  private static func sees() -> String {
    let now = EKEventStore.authorizationStatus(for: .event)
    if #available(iOS 17.0, *), now == .fullAccess { return "yes" }
    return now == .notDetermined ? "ask" : "no"
  }
}
