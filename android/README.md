# RemixLab Standalone Android App

This folder is a complete standalone Android Studio / Kotlin project that packages **RemixLab** into an installable Android `.apk` with hardware-accelerated rendering, `largeHeap` support for 4K video editing, native gallery video picking, dark edge-to-edge bars, and direct share-from-Gallery intent handling.

## Option 1: Build APK in the Cloud (No Android Studio Needed)
1. Push this project to GitHub.
2. Open the **Actions** tab and run **Build RemixLab Android APK** (`.github/workflows/build-android-apk.yml`).
3. Download **`RemixLab-Android-APK`** and install `app-debug.apk` on your Android phone.

## Option 2: Build Locally in Android Studio
1. From the project root run:
   ```bash
   npm install
   npm run build
   ```
2. Open the `android/` folder in **Android Studio**.
3. Choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
