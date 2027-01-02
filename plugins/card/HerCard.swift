// Her card on his lock screen, and her light in the black pill at the top, while they talk. iOS draws this by itself, out of the app, from the few numbers in HerTalk: each picture stands still, and when
// a new one comes iOS moves from the one to the other for at most two seconds. One idea: light goes into her while she listens, and out of her while she speaks. No word of theirs stands on it.
// What she looks like comes from the app's own lists (Wears.swift, made from src/look): the same shapes, colours and sizes as her light in the app.
import ActivityKit
import SwiftUI
import WidgetKit

// ---- the lists
struct Layer: Decodable {
  let k: String
  let a: Double
  let x: Double?, y: Double?
  let s: [[Double]]
  let c: [Double]?
  let r: Double?
  let o: Double
  let v: Bool?
  let b: Double?, w: Double?
  let add: Bool?
  let line: Double?
  let len: [Double]?, t: [Double]?
}
struct Look: Decodable {
  let ground: [[Double]]
  let corner: Bool
  let edge: [Double]?, tone: [Double]?
  let out: [[Double]]?
  let strong: Double?
  let ring: String
  let ringColour: [Double]
  let seat: Double
  let upright: Bool
  let page: [Layer], small: [Layer]
  let shape: [Double]?
}
struct Sizes: Decodable {
  struct Ring: Decodable { let from, show, ms, soft: Double }
  struct Lamps: Decodable { let columns, rows: Int; let apart, across, low, lit: Double; let step: Int }
  let talks, talkBox, gathered, muted, mute, sign: Double
  let spill: [Double]
  let ring: Ring
  let lamps: Lamps
}
private struct Lists: Decodable { let sizes: Sizes; let looks: [String: Look] }
private let lists = try! JSONDecoder().decode(Lists.self, from: Data(HER_LOOKS.utf8))   // made and checked with the app's own tests
private let sizes = lists.sizes
private func look(_ id: String) -> Look { lists.looks[id] ?? lists.looks["nightblue"]! }

private func colour(_ c: [Double], _ k: Double = 1) -> Color { Color(.sRGB, red: c[0], green: c[1], blue: c[2], opacity: c[3] * k) }
private func thin(_ c: [Double], _ a: Double) -> Color { Color(.sRGB, red: c[0], green: c[1], blue: c[2], opacity: a) }

// every change of a picture takes this long, and then it stands
private let MOVES = Animation.timingCurve(0.3, 0, 0.2, 1, duration: 1.2)

// ---- her light
// an uneven round shape: where it touches its box, in percent of its sides: top, right, bottom, left
struct Petal: Shape {
  let t: [Double]
  func path(in r: CGRect) -> Path {
    let x0 = Double(r.minX), y0 = Double(r.minY), w = Double(r.width) / 100, h = Double(r.height) / 100, k = 0.5522847
    let top = t[0], right = t[1], bottom = t[2], left = t[3]
    func at(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x0 + w * x, y: y0 + h * y) }
    var p = Path()
    p.move(to: at(top, 0))
    p.addCurve(to: at(100, right), control1: at(top + (100 - top) * k, 0), control2: at(100, right * (1 - k)))
    p.addCurve(to: at(bottom, 100), control1: at(100, right + (100 - right) * k), control2: at(bottom + (100 - bottom) * k, 100))
    p.addCurve(to: at(0, left), control1: at(bottom * (1 - k), 100), control2: at(0, left + (100 - left) * k))
    p.addCurve(to: at(top, 0), control1: at(0, left * (1 - k)), control2: at(top * (1 - k), 0))
    p.closeSubpath()
    return p
  }
}

private struct Part: View {
  let l: Layer
  let loud: Double

  private var fill: AnyShapeStyle {
    guard l.s.count > 1, let r = l.r else { return AnyShapeStyle(colour(l.s[0])) }
    let c = l.c ?? [0.5, 0.5], stops = l.s.map { (one: [Double]) in Gradient.Stop(color: colour(one), location: CGFloat(one[4])) }
    return AnyShapeStyle(RadialGradient(gradient: Gradient(stops: stops), center: UnitPoint(x: CGFloat(c[0]), y: CGFloat(c[1])), startRadius: 0, endRadius: CGFloat(r)))
  }

  private var side: CGFloat { CGFloat(l.a) }
  private var line: CGFloat { CGFloat(l.line ?? 1) }
  private var reach: CGFloat { let len = l.len ?? [0.25, 0.75]; return CGFloat(len[0] + (len[1] - len[0]) * loud) }
  private var grows: CGFloat { let w = l.w ?? 0; return CGFloat(1 + w * loud) }
  private var bright: Double { let b = l.b ?? 0, k = l.v == true ? loud : 1 + b * loud; return min(1, l.o * k) }

  @ViewBuilder private var drawn: some View {
    switch l.k {
    case "ring": Circle().strokeBorder(fill, lineWidth: line)
    case "arc": Circle().trim(from: 0, to: reach).stroke(fill, style: StrokeStyle(lineWidth: line, lineCap: .round)).rotationEffect(.degrees(-90)).padding(line / 2)
    case "shape": Petal(t: l.t ?? [50, 50, 50, 50]).fill(fill)
    default: Circle().fill(fill)
    }
  }

  var body: some View {
    drawn
      .frame(width: side, height: side)
      .scaleEffect(grows)
      .opacity(bright)
      .offset(x: CGFloat(l.x ?? 0), y: CGFloat(l.y ?? 0))
      .blendMode(l.add == true ? .screen : .normal)
  }
}

// her body: gathered while she listens or thinks, open while she speaks, in a new pose with each phrase
private struct Her: View {
  let now: HerTalk.ContentState
  let speaks: Bool
  let box: Double
  var small = false

  private var l: Look { look(now.look) }
  private var parts: [Layer] { small ? l.small : l.page }
  private var loud: Double { speaks ? now.loud : 0 }
  private var turned: Double { l.upright || !speaks ? 0 : now.turn }
  private var open: Double { let rest = small ? 0.86 : sizes.gathered; return box * (speaks ? now.size : rest) / l.seat }

  var body: some View {
    ZStack {
      ForEach(parts.indices, id: \.self) { i in Part(l: parts[i], loud: loud) }
    }
    .frame(width: 340, height: 340)
    .compositingGroup()
    .rotationEffect(.degrees(turned))
    .scaleEffect(CGFloat(open))
    .frame(width: CGFloat(box), height: CGFloat(box))
    .modifier(Ends(box: small ? box : nil))
    .opacity(now.shut ? sizes.muted : 1)
  }
}
// the pill gives her a small box and cuts what reaches past it in a straight line: so there her light ends by itself before that
private struct Ends: ViewModifier {
  let box: Double?
  @ViewBuilder func body(content: Content) -> some View {
    if let box {
      content.mask { RadialGradient(stops: [.init(color: .black, location: 0.68), .init(color: .clear, location: 1)], center: .center, startRadius: 0, endRadius: CGFloat(box / 2)) }
    } else { content }
  }
}

// ---- light into her: one ring of her own look, from outside to her edge, then it is gone. iOS moves it once, when the ring of a new piece takes the place of the one before
private let hers = sizes.talkBox * sizes.gathered, wide = hers + 2 * sizes.ring.from      // her own width while she is gathered, and the ring's at its start
private struct Closes: ViewModifier {
  let out: Bool
  func body(content: Content) -> some View {
    content.scaleEffect(CGFloat(out ? 1 : 0.8 * hers / wide)).opacity(out ? sizes.ring.show : 0)
  }
}
private struct Ring: View {
  let l: Look
  private var c: Color { colour(l.ringColour) }
  private var soft: CGFloat { CGFloat(sizes.ring.soft) }

  @ViewBuilder private var drawn: some View {
    switch l.ring {
    case "soft":
      ZStack {
        Circle().inset(by: soft / 2).stroke(c.opacity(0.35), lineWidth: soft)
        Circle().inset(by: soft / 2).stroke(c, lineWidth: soft / 3)
      }
    case "arc": Circle().inset(by: 1).trim(from: 0, to: 0.75).stroke(c, style: StrokeStyle(lineWidth: 2, lineCap: .round)).rotationEffect(.degrees(-60))
    case "shape": Petal(t: l.shape ?? [50, 50, 50, 50]).stroke(c, lineWidth: 1.5)
    case "stars":
      ZStack {
        ForEach(0..<5, id: \.self) { i in Circle().fill(c).frame(width: 3, height: 3).offset(y: CGFloat(-wide / 2)).rotationEffect(.degrees(72 * Double(i))) }
      }
    default: Circle().strokeBorder(c, lineWidth: 1.5)
    }
  }

  var body: some View { drawn.frame(width: CGFloat(wide), height: CGFloat(wide)) }
}

// ---- light out of her: to both edges of the card
private struct Out: View {
  let l: Look
  let speaks: Bool
  let size: Double

  private var grown: Double { speaks ? 0.86 + 0.14 * (size - 1) / 0.12 : 0.2 }
  private func fades(_ c: [Double]) -> [Gradient.Stop] {
    let k = l.strong ?? 1
    return [Gradient.Stop(color: thin(c, 0.36 * k), location: 0), Gradient.Stop(color: thin(c, 0.13 * k), location: 0.42), Gradient.Stop(color: thin(c, 0), location: 1)]
  }

  var body: some View {
    if let out = l.out {
      ZStack {
        ForEach(0..<2, id: \.self) { i in
          EllipticalGradient(stops: fades(out[i]), center: .center, startRadiusFraction: 0, endRadiusFraction: 0.5)
            .frame(width: CGFloat(2 * sizes.spill[0]), height: CGFloat(2 * sizes.spill[1]))
            .offset(x: i == 0 ? -45 : 45)
        }
      }
      .scaleEffect(CGFloat(grown))
      .opacity(speaks ? 1 : 0)
    }
  }
}

// ---- Zinc: in a talk the whole card is her panel of lamps. They light from both edges inward while she listens, and from the middle outward while she speaks
private struct Panel: View {
  let now: HerTalk.ContentState
  let speaks: Bool
  let l: Look

  private func on(_ col: Int, _ row: Int) -> Double {
    let z = sizes.lamps, mid = (z.columns - 1) / 2, d = abs(col - mid), up = abs(row - (z.rows - 1) / 2), far = mid - 3
    let heart = d <= 1 && up <= 1, round = (far + z.step - 1) / z.step, at = now.rings > 0 ? (now.rings - 1) % round + 1 : 0, from = d > far ? 0 : (far - d) / z.step + 1
    if now.shut { return d == 0 && up == 0 ? 0.35 : z.low }
    if speaks {
      let falls = 0.42 - 0.27 * now.loud, high = max(0, 2.7 - Double(d) * falls)
      return d <= far && Double(up) <= high ? z.lit * (1 - 0.045 * Double(d)) : z.low
    }
    if heart { return 0.7 }
    if at > 0 && from == at && up < 2 { return z.lit * (up > 0 ? 0.7 : 1) }
    return at > 0 && from > 0 && from < at && up == 0 ? 0.3 : z.low
  }

  var body: some View {
    let z = sizes.lamps, gap = CGFloat(z.apart - z.across), wide = CGFloat(z.across)
    HStack(spacing: gap) {
      ForEach(0..<z.columns, id: \.self) { col in
        VStack(spacing: gap) {
          ForEach(0..<z.rows, id: \.self) { row in
            Circle().fill(colour(l.ringColour)).frame(width: wide, height: wide).opacity(on(col, row))
          }
        }
      }
    }
  }
}

// ---- the card
private struct Talk: View {
  let now: HerTalk.ContentState
  let stale: Bool
  var ground = true
  @Environment(\.isLuminanceReduced) var asleep              // the always-on screen: half as bright, and nothing moves

  var body: some View {
    let l = look(now.look), speaks = now.speaks && !stale
    ZStack {
      if ground {
        LinearGradient(colors: [colour(l.ground[0]), colour(l.ground[1])], startPoint: l.corner ? .topLeading : .top, endPoint: l.corner ? .bottomTrailing : .bottom)
        if let tone = l.tone { Rectangle().fill(colour(tone)).opacity(speaks ? 1 : 0) }
      }
      if l.ring == "lamps" {
        Panel(now: now, speaks: speaks, l: l)
      } else {
        Out(l: l, speaks: speaks, size: now.size)
        if !speaks && !now.shut && now.rings > 0 {
          Ring(l: l).id(now.rings).transition(.asymmetric(insertion: .modifier(active: Closes(out: true), identity: Closes(out: false)), removal: .identity))
        }
        Her(now: now, speaks: speaks, box: sizes.talkBox)
      }
      if now.shut {
        HStack {
          Spacer()
          Image(systemName: "mic.slash.fill").font(.system(size: 17, weight: .medium)).foregroundStyle(.white.opacity(0.92)).padding(.trailing, CGFloat(sizes.mute - 10))
        }
      }
      if ground, let edge = l.edge { RoundedRectangle(cornerRadius: 24).strokeBorder(colour(edge), lineWidth: 1) }
    }
    .frame(maxWidth: .infinity)
    .frame(height: CGFloat(sizes.talks))
    .clipped()
    .opacity(asleep ? 0.5 : 1)
    .animation(asleep ? nil : MOVES, value: now)
    .accessibilityElement()
    .accessibilityLabel(speaks ? "She speaks" : "She listens")
  }
}

struct HerCard: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: HerTalk.self) { c in
      Talk(now: c.state, stale: c.isStale)
        .activityBackgroundTint(colour(look(c.state.look).ground[0]))
        .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { c in
      let speaks = c.state.speaks && !c.isStale
      return DynamicIsland {
        DynamicIslandExpandedRegion(.bottom) { Talk(now: c.state, stale: c.isStale, ground: false) }
      } compactLeading: {
        Her(now: c.state, speaks: speaks, box: 24, small: true).animation(MOVES, value: c.state)
      } compactTrailing: {
        if c.state.shut { Image(systemName: "mic.slash.fill").font(.system(size: 12, weight: .medium)).foregroundStyle(.white.opacity(0.92)) }
      } minimal: {
        Her(now: c.state, speaks: speaks, box: 24, small: true).animation(MOVES, value: c.state)
      }
      .keylineTint(colour(look(c.state.look).ringColour))
    }
  }
}

@main
struct HerCards: WidgetBundle {
  var body: some Widget { HerCard() }
}
