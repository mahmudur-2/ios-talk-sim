// The config plugin of an app that renews its own screens: the app delegate asks modules/renew for the program to start with, and the install says when it was made and what its native part is.
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');
const fits = require('./fits.js');

const OWN = 'return Bundle.main.url(forResource: "main", withExtension: "jsbundle")', ASKS = OWN.replace('return ', 'return Renew.bundle() ?? ');
const IMPORT = 'internal import PhoneRenew   // Expo\'s generated modules provider imports it as \'internal\'; Swift wants one level\n';

module.exports = (config) => {
  config = withInfoPlist(config, (c) => {
    c.modResults.PhoneRenewMade = Date.now();
    c.modResults.PhoneRenewFits = fits(c.modRequest.projectRoot);
    return c;
  });
  return withAppDelegate(config, (c) => {
    const s = c.modResults.contents;
    if (!s.includes(ASKS)) {
      if (c.modResults.language !== 'swift' || s.split(OWN).length !== 2) throw new Error('with-renew: the app delegate does not name its program in the one place that is known');
      c.modResults.contents = IMPORT + s.replace(OWN, ASKS);
    }
    return c;
  });
};
