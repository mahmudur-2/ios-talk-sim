// The app's own bundler settings. Only the page in a browser (index.web.js) reaches outside this folder: to the mockup beside it.
const path = require('node:path');
const fs = require('node:fs');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const mockup = path.resolve(__dirname, '..', 'mockup');
if (fs.existsSync(mockup)) {
  config.watchFolders = [...(config.watchFolders ?? []), mockup];
  config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
}
module.exports = config;
