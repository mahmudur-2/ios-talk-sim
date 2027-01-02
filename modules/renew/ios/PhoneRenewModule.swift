// The native piece of an app that renews its own screens, for src/renew/renew.ts. Versions.swift decides; here it meets React Native:
// - Renew.bundle() is what the app delegate starts with (plugins/with-renew.js puts it there).
// - A program that came and falls does not take the app down with it: the app goes on with the last one that stood. One that shows no first screen within SHOWS_S seconds on
//   the glass is taken for a fall too. The program of the install keeps the ways of every other app.
// - What is asked for, and when, is JavaScript's; what is taken is decided here alone.
import ExpoModulesCore
import Foundation
import React
import UIKit

private let SHOWS_S = 15

public enum Renew {
  static let versions: Versions = {
    let info = Bundle.main.infoDictionary ?? [:], files = FileManager.default
    let home = (try? files.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)) ?? files.temporaryDirectory
    // an install that does not say when it was made, or what its native part is, takes nothing
    return Versions(
      home: home.appendingPathComponent("renew", isDirectory: true),
      own: Bundle.main.bundleURL,
      made: (info["PhoneRenewMade"] as? NSNumber)?.doubleValue ?? .infinity,
      fits: info["PhoneRenewFits"] as? String ?? "",
      key: Data(base64Encoded: SIGNED_BY) ?? Data(),
      get: Way.get
    )
  }()

  // the public half of the key on his PC. A simulator has nothing of his, and takes what the flows sign (.maestro/renew.mjs)
#if targetEnvironment(simulator)
  private static let SIGNED_BY = "vYTHZg1w8q1QwBxgodRA1+81rQiBc187Jap2Lo+SVhs="
#else
  private static let SIGNED_BY = "hteWjxoR4/vVZR31q1PRhIO4ZhNE+kVxB5Ibql6xydo="
#endif

  private static var guarded = false

  // the program to start with; nil: the one of the install, and that one falls as any app does
  public static func bundle() -> URL? {
    let url = versions.start()
    if url != nil, !guarded {
      guarded = true
      RCTSetFatalHandler { _ in Renew.goesOn() }
      RCTSetFatalExceptionHandler { _ in Renew.goesOn() }
      watch(SHOWS_S)
    } else if url == nil, guarded {
      guarded = false
      RCTSetFatalHandler(nil)
      RCTSetFatalExceptionHandler(nil)
    }
    return url
  }

  // it fell: the app starts its program anew, with the one that stood. From the run loop and not from a block of the main queue: the modules of the one that fell are taken down on that queue,
  // and Expo has seen a reload wait for itself there (AppContext.reloadAppAsync)
  private static func goesOn() {
    guard versions.fell() == .on else { return }
    RunLoop.main.perform(inModes: [.common]) { RCTTriggerReloadCommandListeners("renew: back to the one that stood") }
    CFRunLoopWakeUp(CFRunLoopGetMain())
  }

  // only the seconds on the glass count: an app that iOS lays to rest shows nothing, and that is no fault
  private static func watch(_ left: Int) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
      guard versions.waits else { return }
      let now = UIApplication.shared.applicationState == .active ? left - 1 : left
      if now > 0 { watch(now) } else { goesOn() }
    }
  }
}

// one question to her server. It keeps nothing, and it goes nowhere else: a door that sends it on gets no keys
private final class Way: NSObject, URLSessionTaskDelegate {
  private static let one = Way()
  private static let session: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.requestCachePolicy = .reloadIgnoringLocalCacheData
    c.httpShouldSetCookies = false
    return URLSession(configuration: c)
  }()

  static let get: Versions.Get = { url, keys, seconds in
    guard let url = URL(string: url) else { return nil }
    var ask = URLRequest(url: url, timeoutInterval: seconds)
    for (name, value) in keys { ask.setValue(value, forHTTPHeaderField: name) }
    guard let (data, r) = try? await session.data(for: ask, delegate: one), let code = (r as? HTTPURLResponse)?.statusCode else { return nil }
    return (data, code)
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest) async -> URLRequest? { nil }
}

public class PhoneRenewModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneRenew")

    Function("facts") { () -> [String: Any] in Renew.versions.facts() }
    // the first screen is there
    Function("well") { Renew.versions.well() }
    Function("turn") { (on: Bool) in Renew.versions.turn(on: on) }
    AsyncFunction("look") { (door: String, keys: [String: String], promise: Promise) in
      _ = Task { promise.resolve(await Renew.versions.look(door: door, keys: keys)) }
    }
  }
}
