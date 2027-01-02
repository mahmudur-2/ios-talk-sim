// A press that leaves the phone locked ("Talk, phone locked", plugins/TalkIntent.swift) lets the talk's sound open behind the locked screen: for the next seconds, and once.
import Foundation
import os

public enum SoundBehind {
  private static let asked = OSAllocatedUnfairLock<Double?>(initialState: nil), open = OSAllocatedUnfairLock(initialState: false)
  static let SECONDS = 8.0

  static var may: Bool { asked.withLock { $0.map { ProcessInfo.processInfo.systemUptime - $0 < SECONDS } ?? false } }
  static func runs() { open.withLock { $0 = true }; asked.withLock { $0 = nil } }
  static func ends() { open.withLock { $0 = false } }
  public static var talks: Bool { open.withLock { $0 } }   // a talk has the sound now

  // true: her ear is open. iOS lets the sound begin only while the press still runs, so the press waits for it here
  public static func opens(_ press: () -> Void) async -> Bool {
    asked.withLock { $0 = ProcessInfo.processInfo.systemUptime }
    press()
    for _ in 0..<Int(SECONDS * 10) {
      try? await Task.sleep(nanoseconds: 100_000_000)
      if asked.withLock({ $0 == nil }) { return true }
    }
    asked.withLock { $0 = nil }
    return false
  }
}
