// Her card on the lock screen and her light in the black pill at the top, while they talk (a Live Activity), for src/outside/card.ts. iOS draws it with the second signed part of the app
// (plugins/card). begin() lays it down and works only while the app is in front; turn() gives it a new picture; end() takes it away at once. Where iOS says no, or the second part is not in this
// install, begin() says false and nothing else happens. Nothing goes over the network.
// Behind a locked screen iOS lets only a press lay one down (HerCard.lies(), for plugins/TalkIntent.swift); begin() then takes that one over.
import ActivityKit
import ExpoModulesCore
import Foundation

struct CardPicture: Record {
  @Field var look = "nightblue"
  @Field var speaks = false
  @Field var loud = 0.0
  @Field var size = 1.0
  @Field var turn = 0.0
  @Field var rings = 0
  @Field var shut = false

  var state: HerTalk.ContentState { .init(look: look, speaks: speaks, loud: loud, size: size, turn: turn, rings: rings, shut: shut) }
}

// The second signed part lies in the app only where there is a profile for it (app-device.mjs). Where it does not, nothing here asks iOS for anything
private let drawn = (try? FileManager.default.contentsOfDirectory(atPath: Bundle.main.builtInPlugInsPath ?? ""))?.contains { $0.hasSuffix(".appex") } ?? false

// one after the other, in the order in which they came
private actor Cards {
  static let shared = Cards()
  private var card: Activity<HerTalk>?, look = CardPicture().look

  // what the press lays down: she listens, in the look that she had last
  func first() async -> Bool {
    var picture = CardPicture()
    picture.look = look
    return await lay(picture.state, until: Date().addingTimeInterval(8 * 60 * 60))
  }

  func lay(_ state: HerTalk.ContentState, until: Date) async -> Bool {
    look = state.look
    if let card, card.activityState == .active {
      await card.update(ActivityContent(state: state, staleDate: until))
      return true
    }
    await takeAway()
    card = try? Activity.request(attributes: HerTalk(), content: ActivityContent(state: state, staleDate: until), pushType: nil)
    return card != nil
  }

  func turn(_ state: HerTalk.ContentState, until: Date) async {
    await card?.update(ActivityContent(state: state, staleDate: until))
  }

  // also one that an earlier run of the app left behind: nobody can turn that one any more
  func takeAway() async {
    card = nil
    for old in Activity<HerTalk>.activities { await old.end(nil, dismissalPolicy: .immediate) }
  }
}

public enum HerCard {
  // true: a card of hers lies on the lock screen now
  public static func lies() async -> Bool { drawn && ActivityAuthorizationInfo().areActivitiesEnabled ? await Cards.shared.first() : false }
  public static func goes() async { await Cards.shared.takeAway() }
}

public class PhoneCardModule: Module {
  // calls from JavaScript wait here in a line, so a newer picture never comes before an older one
  private var last: Task<Void, Never>?
  private let lock = NSLock()
  private func next(_ work: @escaping @Sendable () async -> Void) {
    lock.withLock {
      let before = last
      last = Task {
        await before?.value
        await work()
      }
    }
  }

  public func definition() -> ModuleDefinition {
    Name("PhoneCard")

    OnCreate { if drawn { self.next { await Cards.shared.takeAway() } } }

    Function("may") { () -> Bool in drawn && ActivityAuthorizationInfo().areActivitiesEnabled }

    // stands: ms after which the picture is no longer true, and a lit one falls back to gathered
    AsyncFunction("begin") { (picture: CardPicture, stands: Double, promise: Promise) in
      let state = picture.state, until = Date().addingTimeInterval(stands / 1000)
      self.next {
        let lies = await Cards.shared.lay(state, until: until)
        promise.resolve(lies)
      }
    }

    Function("turn") { (picture: CardPicture, stands: Double) in
      let state = picture.state, until = Date().addingTimeInterval(stands / 1000)
      self.next { await Cards.shared.turn(state, until: until) }
    }

    Function("end") { self.next { await Cards.shared.takeAway() } }
  }
}
