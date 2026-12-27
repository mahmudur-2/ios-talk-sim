// Native theme preference storage (synchronous UserDefaults for no-flash startup) and iOS frosted glass view.
// - PhoneLookModule reads/writes the selected theme id and light/dark page colours synchronously so both
//   AppDelegate's customize(_ rootView:) and JavaScript's first render start in the chosen theme with no flash.
// - getName is the name under the app's icon. It is given when the build is signed, so no file of this public repository holds it.
// - tick is one short tap under his finger, copy puts a text where Paste finds it. An iPhone keeps ticks silent while the
//   microphone is open; that is left so, until a try on the phone shows that her ear does not hear them.
// - PhoneGlassView renders a leaf UIVisualEffectView (no React children mounted inside it) respecting
//   UIAccessibility.isReduceTransparencyEnabled.
import ExpoModulesCore
import UIKit

private let THEME_ID_KEY = "phone-theme-id"
private let THEME_LIGHT_KEY = "phone-theme-light"
private let THEME_DARK_KEY = "phone-theme-dark"
private let THEME_HOME_KEY = "phone-theme-home"

private func parseHexColor(_ hex: String) -> UIColor? {
  guard hex.count == 7, hex.hasPrefix("#"), let value = UInt32(hex.dropFirst(), radix: 16) else {
    return nil
  }
  return UIColor(
    red: CGFloat((value >> 16) & 255) / 255.0,
    green: CGFloat((value >> 8) & 255) / 255.0,
    blue: CGFloat(value & 255) / 255.0,
    alpha: 1.0
  )
}

public final class PhoneGlassView: ExpoView {
  private let effectView = UIVisualEffectView(effect: nil)
  private var blurRadius: Double = 0
  private var mode: String = "dark"
  private var transparencyObserver: NSObjectProtocol?

  required public init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    isUserInteractionEnabled = false
    isAccessibilityElement = false
    accessibilityElementsHidden = true
    clipsToBounds = true
    backgroundColor = .clear
    effectView.isUserInteractionEnabled = false
    effectView.isAccessibilityElement = false
    effectView.accessibilityElementsHidden = true
    addSubview(effectView)
    transparencyObserver = NotificationCenter.default.addObserver(
      forName: UIAccessibility.reduceTransparencyStatusDidChangeNotification,
      object: nil,
      queue: .main
    ) { [weak self] _ in
      self?.applyEffect()
    }
  }

  deinit {
    if let observer = transparencyObserver {
      NotificationCenter.default.removeObserver(observer)
    }
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    effectView.frame = bounds
  }

  func setBlur(_ radius: Double) {
    blurRadius = radius
    applyEffect()
  }

  func setMode(_ nextMode: String) {
    mode = nextMode
    applyEffect()
  }

  private func applyEffect() {
    if blurRadius <= 0 || UIAccessibility.isReduceTransparencyEnabled {
      effectView.effect = nil
      return
    }
    let dark = mode == "dark"
    let style: UIBlurEffect.Style
    if blurRadius <= 16 {
      style = dark ? .systemUltraThinMaterialDark : .systemUltraThinMaterialLight
    } else if blurRadius <= 24 {
      style = dark ? .systemThinMaterialDark : .systemThinMaterialLight
    } else {
      style = dark ? .systemMaterialDark : .systemMaterialLight
    }
    effectView.effect = UIBlurEffect(style: style)
  }
}

public class PhoneLookModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PhoneLook")

    Function("getTheme") { () -> String? in
      UserDefaults.standard.string(forKey: THEME_ID_KEY)
    }

    Function("setTheme") { (id: String, lightHex: String, darkHex: String, home: String?) in
      let defaults = UserDefaults.standard
      let homeMode = home == "light" ? "light" : "dark"
      defaults.set(id, forKey: THEME_ID_KEY)
      defaults.set(lightHex, forKey: THEME_LIGHT_KEY)
      defaults.set(darkHex, forKey: THEME_DARK_KEY)
      defaults.set(homeMode, forKey: THEME_HOME_KEY)
      guard let light = parseHexColor(lightHex), let dark = parseHexColor(darkHex) else { return }
      let homeDark = homeMode == "dark"
      DispatchQueue.main.async {
        let dynamic = UIColor { traits in
          switch traits.userInterfaceStyle {
          case .dark: return dark
          case .light: return light
          default: return homeDark ? dark : light
          }
        }
        for scene in UIApplication.shared.connectedScenes {
          guard let windowScene = scene as? UIWindowScene else { continue }
          for window in windowScene.windows {
            window.backgroundColor = dynamic
            window.rootViewController?.view.backgroundColor = dynamic
          }
        }
      }
    }

    Function("getName") { () -> String? in
      (Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") ?? Bundle.main.object(forInfoDictionaryKey: "CFBundleName")) as? String
    }

    Function("tick") { (kind: String) in
      DispatchQueue.main.async {
        switch kind {
        case "yes": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "soft": UIImpactFeedbackGenerator(style: .soft).impactOccurred()
        default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
      }
    }

    Function("copy") { (text: String) in
      DispatchQueue.main.async { UIPasteboard.general.string = text }
    }

    View(PhoneGlassView.self) {
      Prop("blur") { (view: PhoneGlassView, radius: Double) in
        view.setBlur(radius)
      }
      Prop("mode") { (view: PhoneGlassView, mode: String) in
        view.setMode(mode)
      }
    }
  }
}
