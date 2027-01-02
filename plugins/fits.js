// What a newer program of the screens must be made for: the native part of an install, as one short sum. The install carries it (with-renew.js), the paper of a newer program carries
// it (app-renew.mjs), and the phone takes only what has the same one (modules/renew). So nothing that comes by itself can need, or change, what the app may do on his phone.
// Native: the app's own Swift, its config, its plugins and its letters, and the packages it is built with.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// vendor: what a plugin fetched, by the sum that stands in the plugin itself
const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== 'vendor').flatMap((e) => (e.isDirectory() ? under(path.join(dir, e.name)) : [path.join(dir, e.name)]));

module.exports = (root) => {
  const at = (...p) => path.join(root, ...p), own = fs.readdirSync(at('modules')).flatMap((m) => [at('modules', m, 'expo-module.config.json'), ...under(at('modules', m, 'ios'))]);
  const files = [at('app.json'), at('package-lock.json'), ...under(at('plugins')), ...under(at('assets/letters')), ...own].map((f) => [path.relative(root, f).split(path.sep).join('/'), f]).sort(([a], [b]) => (a < b ? -1 : 1));
  const sum = crypto.createHash('sha256');
  for (const [name, f] of files) sum.update(`${name}\0${fs.readFileSync(f, 'utf8').replace(/\r/g, '')}\0`);
  return sum.digest('hex').slice(0, 16);
};
