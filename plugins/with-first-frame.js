// The config plugin of the first frame (no flash at the start): the launch screen and the view behind React draw the theme's
// page colour, light or dark as the phone is, before the first frame of JavaScript. app.json gives the two colours (the first
// theme's page; src/look/first-frame.test.ts holds them equal to src/look/themes.ts). It writes a colour set into the app's asset
// catalog, points the launch screen's background at it, and sets it on React's root view through the open override point
// customize(_:) of Expo's ExpoReactNativeFactoryDelegate. A template that no longer has the line it changes stops the build.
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
const SWIFT = `\n  override func customize(_ rootView: UIView) {\n    super.customize(rootView)\n    rootView.backgroundColor = UIColor(named: "${NAME}")\n  }\n`;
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
