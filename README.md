# Games

Small browser games, served at https://sheshant.github.io/games/

- **Snakes & Ladders**: 2-player online game. Sign in with Google, start a game to get a 6-digit code, and your friend joins with it. Built on Firebase (Auth + Firestore, free Spark plan). A room's data is deleted when the game ends.
- **Starforge**: a solo fusion puzzle.

Built with Next.js (static export) and deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## Develop

```bash
npm install
npm run dev:emulators                           # local Firebase Auth + Firestore (needs Java 21+)
NEXT_PUBLIC_USE_EMULATORS=1 npm run dev         # http://localhost:3000/games
```

## Test

```bash
npm run test:board    # board logic, and that firestore.rules matches the board
npm run test:rules    # security rules against the Firestore emulator
```

## Firebase

- `lib/firebaseConfig.ts` holds the web config. It is public by design; access is controlled by `firestore.rules`.
- Deploy rules: `npx firebase deploy --only firestore`
- The board's snakes and ladders live in `lib/board.ts` **and** `firestore.rules`; `npm run test:board` fails if they differ.

## Android app

The Android app wraps an "app" build of this site with [Capacitor](https://capacitorjs.com).
It opens straight into Snakes & Ladders and signs in with the phone's own Google account picker
(`@capacitor-firebase/authentication`), then uses the same Firebase code as the website.

Needs JDK 21 and the Android SDK (command-line tools are enough).

```bash
npm run build:app                 # static app build + copy into android/
cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Google sign-in only works for builds signed with a key whose SHA-1/SHA-256 is registered on the
Android app in Firebase (Project settings → Your apps). The debug key on the build Mac is
registered; a Play Store release key would need adding too.

App icon and splash screens come from `assets/logo.svg`:
`npx @capacitor/assets generate --android --assetPath assets --iconBackgroundColor '#143323' --splashBackgroundColor '#143323'`.
