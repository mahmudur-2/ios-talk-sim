// What her card on the lock screen is told while they talk. The same file stands in both signed parts, for iOS hands the one to the other by this name: here in the app, and in the part that iOS
// draws the card with (plugins/with-card.js lays it there). Numbers and the name of his look, never a word of theirs.
import ActivityKit

struct HerTalk: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var look: String      // his look, by its id
    var speaks: Bool      // light goes out of her; else she listens or thinks, and is gathered
    var loud: Double      // how loud this phrase of hers is, 0 to 1
    var size: Double      // how far she is open in this phrase
    var turn: Double      // degrees: each phrase has a pose of its own
    var rings: Int        // pieces of his that she has heard: each one closes a ring into her
    var shut: Bool        // her ear is shut
  }
}
