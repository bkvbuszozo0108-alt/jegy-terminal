# SWSC Card Check (Android)

Scanner-only app for the Zebra TC56. Full-screen WebView around `app/src/main/assets/index.html`.

- Load the register: in the card generator, set a PIN and press **Download scanner app**; open that `SWSC_Card_Check.html` file in the app with **Register → Choose file**.
- Unlock with the PIN, then scan (DataWedge keystroke output, with or without Enter).
- Screenshots are blocked (FLAG_SECURE); the screen stays on while the app is open.

Build: GitHub Actions workflow `.github/workflows/swsc-scanner-app.yml` (published to gh-pages `apk/card-check.apk`) (or `gradle :app:assembleRelease` with the Android SDK).
