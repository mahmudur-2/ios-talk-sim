// The config plugin of her card on the lock screen: a second signed part in the app, which iOS runs by itself to draw the card (Apple: a Live Activity is drawn by a widget extension). Its Swift lies in
// plugins/card; HerTalk.swift, what the card is told, is the very file of modules/card. It asks for no right and no key. An install whose owner has no profile for this second part is signed without
// it: then the app is whole all the same, and no card comes.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withInfoPlist, withXcodeProject } = require('expo/config-plugins');

const NAME = 'HerCard';
const files = (root) => [...['HerCard.swift', 'Wears.swift'].map((f) => path.join(root, 'plugins/card', f)), path.join(root, 'modules/card/ios/HerTalk.swift')];
const plist = (version, build) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${Object.entries({ CFBundleDevelopmentRegion: 'en', CFBundleDisplayName: '$(PRODUCT_NAME)', CFBundleExecutable: '$(EXECUTABLE_NAME)', CFBundleIdentifier: '$(PRODUCT_BUNDLE_IDENTIFIER)', CFBundleInfoDictionaryVersion: '6.0', CFBundleName: '$(PRODUCT_NAME)', CFBundlePackageType: 'XPC!', CFBundleShortVersionString: version, CFBundleVersion: build }).map(([k, v]) => `  <key>${k}</key>\n  <string>${v}</string>`).join('\n')}
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
`;

// the part in the project: its files, its settings, and that the app carries it
function add(proj, { id, sources, ios }) {
  if (proj.pbxTargetByName(NAME)) return;
  const o = proj.hash.project.objects;
  o.PBXTargetDependency ??= {};                                            // a project of one target has neither, and the tool then leaves the dependency out without a word
  o.PBXContainerItemProxy ??= {};
  const group = proj.addPbxGroup([...sources, `${NAME}-Info.plist`], NAME, NAME);
  proj.addToPbxGroup(group.uuid, proj.getFirstProject().firstProject.mainGroup);
  const target = proj.addTarget(NAME, 'app_extension', NAME, id);
  proj.addBuildPhase(sources, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
  proj.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);
  proj.addBuildPhase([], 'PBXResourcesBuildPhase', 'Resources', target.uuid);
  for (const c of Object.values(proj.pbxXCBuildConfigurationSection())) {
    if (c.buildSettings?.PRODUCT_NAME !== `"${NAME}"`) continue;
    Object.assign(c.buildSettings, { APPLICATION_EXTENSION_API_ONLY: 'YES', CLANG_ENABLE_MODULES: 'YES', GENERATE_INFOPLIST_FILE: 'NO', IPHONEOS_DEPLOYMENT_TARGET: ios, SWIFT_VERSION: '5.0', TARGETED_DEVICE_FAMILY: '"1,2"' });
  }
}

const withCard = (config) => {
  config = withInfoPlist(config, (c) => { c.modResults.NSSupportsLiveActivities = true; return c; });
  config = withDangerousMod(config, ['ios', (c) => {
    const { projectRoot, platformProjectRoot } = c.modRequest, to = path.join(platformProjectRoot, NAME);
    fs.mkdirSync(to, { recursive: true });
    for (const f of files(projectRoot)) fs.copyFileSync(f, path.join(to, path.basename(f)));
    fs.writeFileSync(path.join(to, `${NAME}-Info.plist`), plist(c.version ?? '1.0.0', c.ios?.buildNumber ?? '1'));
    return c;
  }]);
  return withXcodeProject(config, (c) => {
    // the app's own lowest iOS: a part that asked for a newer one would not be taken along
    const own = Object.values(c.modResults.pbxXCBuildConfigurationSection()).map((x) => x.buildSettings?.IPHONEOS_DEPLOYMENT_TARGET).filter(Boolean);
    add(c.modResults, { id: `${c.ios.bundleIdentifier}.card`, sources: files(c.modRequest.projectRoot).map((f) => path.basename(f)), ios: own[0] ?? '16.4' });
    return c;
  });
};
module.exports = withCard;
module.exports.add = add;
