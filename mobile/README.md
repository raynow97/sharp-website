# Sharp for iOS and Android

This folder wraps the web app in `../app` with Capacitor. One codebase serves the web, iOS and Android.

## Build

Needs Node 24 or newer, Xcode (iOS) and Android Studio (Android).

1. Run `npm install`.
2. Run `npm run ios` or `npm run android`. This copies `../app`, `../shared`, `../vendor` and `../library` into `www/`, syncs, and opens the native project.
3. In Xcode, set your Team under Signing. Then run on your phone.
4. In Android Studio, press Run with your phone connected (USB debugging on).

After any change in those folders, run `npm run sync`.

## Build for the stores

Raise the number for every upload: `versionCode` in `android/app/build.gradle`, `CURRENT_PROJECT_VERSION` in the Xcode project.

**Android.** Make the upload key once, and keep a copy of the file and its password in a safe place:

```
keytool -genkeypair -v -keystore ~/sharp-keys/upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Put `storeFile` (full path), `storePassword`, `keyAlias` and `keyPassword` in `android/keystore.properties`. Git ignores that file. Then:

```
npm run sync
cd android && ./gradlew bundleRelease
```

The result is `android/app/build/outputs/bundle/release/app-release.aab`.

**iPhone and iPad.** Run `npm run sync`. In Xcode, choose Any iOS Device, then Product > Archive.

## Notes

- App id: `com.getsharpapp.sharp`. If you reserved another id in App Store Connect or Play Console, change it in `capacitor.config.json` before the first upload.
- Icons and splash screens come from `assets/` (`npx @capacitor/assets generate`).
- The apps have no buy button and no link to buy. Read "Before you submit" in STORE.md before Pro goes on sale: Apple must first accept Sharp as a reader app.
- The app needs `app/config.js` filled in (Supabase keys) before release.
