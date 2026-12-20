# Rules for any coding agent in this repository

- Never push by hand. The only way to push is `app-push.mjs` (read its head).
- No cloud service that builds, signs or updates the app, and no account for one. The cloud tests are the workflows in `.github/workflows/`; `ios-sim.yml` runs the Maestro flows.
- The app speaks only with the address typed into its settings. No analytics, no crash reporter, no library that sends data to its maker.
- Nothing private in a file or in a commit message: no path of a PC, no name, no mail address, no host name, no key or token. Test data is made up.
- Before you use an API of Expo, React Native, Apple or Maestro, read its docs for the version this repo uses: Expo and React Native in `package.json`; Maestro and the Apple runner in `.github/workflows/ios-sim.yml`. Never write one from memory.
- TypeScript strict. Run `npx tsc --noEmit`, `npm test` and `npm run test:stub` before you say done. `npm run test:door` skips (and passes) unless it is given her server code.
