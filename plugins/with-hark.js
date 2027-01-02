// The config plugin of the ear that waits for her name (modules/sound: Hark.swift). What looks for it is a library of others, k2-fsa/sherpa-onnx (Apache-2.0), as Apple's framework. It is fetched where
// the native project is made, by its address and its sum, and never lies in this repository. What it looks for does not come from here either: it is laid into the app where the app is signed.
const { withDangerousMod } = require('expo/config-plugins');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FROM = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/xcframework/sherpa-onnx-v2.0.4-ios-shared-onnxruntime-static.xcframework.zip';
const SUM = 'sha512-rTlK9tqMz9pduhhilpUaxpexUm9JCN8fcI1niGHEUkXaw1rvy9YLzsStL5vm6SAPy+KSzUEI6R8As7QbzfSWrA==';   // as npm writes them

module.exports = (config) => withDangerousMod(config, ['ios', (c) => {
  const to = path.join(c.modRequest.projectRoot, 'modules/sound/ios/vendor'), zip = path.join(to, 'finder.zip');
  if (fs.existsSync(path.join(to, 'SherpaOnnxC.xcframework'))) return c;
  fs.mkdirSync(to, { recursive: true });
  execFileSync('curl', ['-fsSL', '--retry', '3', '--max-time', '300', '-o', zip, FROM], { stdio: 'inherit' });
  const sum = `sha512-${crypto.createHash('sha512').update(fs.readFileSync(zip)).digest('base64')}`;
  if (sum !== SUM) throw new Error(`with-hark: the finder that came is another one (${sum})`);
  execFileSync('unzip', ['-q', zip, '-d', to], { stdio: 'inherit' });
  fs.rmSync(zip);
  return c;
}]);
