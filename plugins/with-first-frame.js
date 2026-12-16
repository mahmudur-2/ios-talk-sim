// The config plugin of the first frame (no flash at the start):
// - Platform limit: iOS renders SplashScreen.storyboard statically out-of-process before app code runs and cannot read
//   UserDefaults at launch, so the storyboard stays on the static FirstFrame asset color set (Night Blue, dark in both).
// - First native frame (customize(_ rootView:)): before JS starts, reads the stored theme's light/dark page colors and
//   home mode from UserDefaults and applies a dynamic UIColor resolving .light, .dark, and .unspecified; the app stores the page colour of the mode he chose for both.
const fs = require('fs');
const path = require('path');
const { IOSConfig, withAppDelegate, withDangerousMod } = require('expo/config-plugins');

const NAME = 'FirstFrame';
const HEX = /^#[0-9a-f]{6}$/i;
const parts = (hex) => [1, 3, 5].map((at) => (parseInt(hex.slice(at, at + 2), 16) / 255).toFixed(3));
const entry = (hex, dark) => {
  const [red, green, blue] = parts(hex);
  return { ...(dark ? { appearances: [{ appearance: 'luminosity', value: 'dark' }] } : {}), idiom: 'universal',
    color: { 'color-space': 'srgb', components: { alpha: '1.000', red, green, blue } } };
};
const BACK = '<color key="backgroundColor" systemColor="systemBackgroundColor"/>';
const HOOK = '// Extension point for config-plugins';
const SWIFT = [
  '',
  '  override func customize(_ rootView: UIView) {',
  '    super.customize(rootView)',
  '    rootView.backgroundColor = UIColor(named: "FirstFrame")',
  '    if let l = UserDefaults.standard.string(forKey: "phone-theme-light"),',
  '       let d = UserDefaults.standard.string(forKey: "phone-theme-dark"),',
  '       l.count == 7, d.count == 7 {',
  '      let parse: (String) -> UIColor? = { s in',
  '        guard s.hasPrefix("#"), let v = UInt32(s.dropFirst(), radix: 16) else { return nil }',
  '        return UIColor(red: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)',
  '      }',
  '      let homeDark = (UserDefaults.standard.string(forKey: "phone-theme-home") ?? "dark") == "dark"',
  '      if let lc = parse(l), let dc = parse(d) {',
  '        let bg = UIColor { traits in',
  '          switch traits.userInterfaceStyle {',
  '          case .dark: return dc',
  '          case .light: return lc',
  '          default: return homeDark ? dc : lc',
  '          }',
  '        }',
  '        rootView.backgroundColor = bg',
  '        rootView.window?.backgroundColor = bg',
  '      }',
  '    }',
  '  }',
  '',
].join('\n');
const must = (ok, what) => { if (!ok) throw new Error(`with-first-frame: ${what}`); };

module.exports = (config, { light, dark } = {}) => {
  must(HEX.test(light) && HEX.test(dark), 'light and dark are #rrggbb');
  config = withDangerousMod(config, ['ios', async (c) => {
    const root = IOSConfig.Paths.getSourceRoot(c.modRequest.projectRoot);
    const set = path.join(root, 'Images.xcassets', `${NAME}.colorset`);
    fs.mkdirSync(set, { recursive: true });
    fs.writeFileSync(path.join(set, 'Contents.json'), JSON.stringify({ colors: [entry(light, false), entry(dark, true)], info: { version: 1, author: 'expo' } }, null, 2));
    const board = path.join(root, 'SplashScreen.storyboard'), xml = fs.readFileSync(board, 'utf8');
    if (!xml.includes(`name="${NAME}"`)) {
      must(xml.includes(BACK) && xml.includes('</resources>'), 'the launch screen has no system background to replace');
      const [red, green, blue] = parts(light);
      fs.writeFileSync(board, xml.replace(BACK, `<color key="backgroundColor" name="${NAME}"/>`).replace('</resources>',
        `    <namedColor name="${NAME}">\n            <color red="${red}" green="${green}" blue="${blue}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>\n        </namedColor>\n    </resources>`));
    }
    return c;
  }]);
  return withAppDelegate(config, (c) => {
    const s = c.modResults.contents;
    if (!s.includes(`UIColor(named: "${NAME}")`)) {
      must(c.modResults.language === 'swift' && s.includes(HOOK), 'the app delegate has no extension point');
      c.modResults.contents = s.replace(HOOK, HOOK + SWIFT);
    }
    return c;
  });
};
