# Sharp for iOS and Android

This folder wraps the web app in `../app` with Capacitor. One codebase serves the web, iOS and Android.

## Build

Needs Node 24 or newer, Xcode (iOS) and Android Studio (Android).

1. Run `npm install`.
2. Run `npm run ios` or `npm run android`. This copies `../app`, `../shared`, `../vendor` and `../library` into `www/`, syncs, and opens the native project.
3. In Xcode, set your Team under Signing. Then run on your phone.
4. In Android Studio, press Run with your phone connected (USB debugging on).

After any change in those folders, run `npm run sync`.

## Notes

- App id: `com.getsharpapp.sharp`. If you reserved another id in App Store Connect or Play Console, change it in `capacitor.config.json` before the first upload.
- Icons and splash screens come from `assets/` (`npx @capacitor/assets generate`).
- The apps have no buy button and no link to buy. Users buy on the website. This follows the App Store "multiplatform services" rule.
- The app needs `app/config.js` filled in (Supabase keys) before release.
