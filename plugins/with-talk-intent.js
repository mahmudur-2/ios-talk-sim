// The config plugin of the press from outside: it puts TalkIntent.swift (the App Intent "Talk" and its App Shortcut) into the
// app's own target, where an intent that opens the app must live. The press reaches JavaScript through modules/outside.
const fs = require('fs');
const path = require('path');
const { IOSConfig } = require('expo/config-plugins');

module.exports = (config) =>
  IOSConfig.XcodeProjectFile.withBuildSourceFile(config, {
    filePath: 'TalkIntent.swift',
    contents: fs.readFileSync(path.join(__dirname, 'TalkIntent.swift'), 'utf8'),
    overwrite: true,
  });
