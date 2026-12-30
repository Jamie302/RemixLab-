# RemixLab Wiki

Welcome to **RemixLab**, a fast, local-first dark-mode TikTok video remix studio built for web, installable mobile PWA, and standalone Android APK packaging.

## 1. Getting Started
1. **Import or pick footage** from the **Clip** tab (`MP4`, `WebM`, `MOV`, `JPG`, `PNG`).
2. **Trim, split, and layer** on the docked multi-track **Timeline**.
3. **Grade & key** in **Effects** (Color sliders, Adobe `.cube` 3D LUTs, Chroma Key, Motion, Text).
4. **Merge & export** in **Merge** and the **Export** modal (`720p`, `1080p`, or `4K` at `24/30/60 FPS`).

Switch between the four dark studio moods (**Midnight**, **Cinema**, **Studio**, **Velvet**) in the viewer toolbar. Enable **Eco Proxy** when editing on lower-end devices for smooth previews without reducing final export resolution.

## 2. Keyboard Shortcuts
| Shortcut | Action |
| --- | --- |
| `Space` | Play or pause preview |
| `S` | Split active clip at playhead |
| `Delete` / `Backspace` | Remove selected clip |
| `Ctrl / Cmd + Z` | Undo last edit |
| `Ctrl / Cmd + Shift + Z` | Redo edit |
| `←` / `→` | Nudge playhead by 0.1s |

## 3. Custom `.cube` 3D LUT Support
Open **Effects → LUT** and click **Import .cube LUT** to load any standard 3D `.cube` file (17³, 33³, or 64³). Adjust **LUT Intensity** or toggle **Compare** above the canvas to drag the live RAW vs. GRADED divider.

## 4. Chroma Key & Overlays
Open **Effects → Chroma** to toggle chroma keying, sample a backdrop color with the **Eyedropper**, and dial in **Similarity**, **Edge Feather**, and **Spill Suppression**. Layer clips on the **Overlay** track to reveal the main video underneath automatically.

## 5. Merge Transitions
- **Hard Cut** (`0.00s`) — instant on-beat cut
- **Cross Dissolve** (`0.45s`) — smooth blended fade
- **Zoom Punch** (`0.35s`) — high-energy scale burst
- **Whip Pan** (`0.30s`) — horizontal camera sweep
- **Glitch Slice** (`0.28s`) — sliced RGB jump cut
- **Luma Wipe** (`0.40s`) — diagonal curtain reveal
- **Beat Flash** (`0.25s`) — exposure flash at the cut

## 6. Standalone Android App
The `android/` directory contains a standalone Kotlin Android Studio project (`app.remixlab.studio`) configured with hardware-accelerated WebView, `largeHeap` for 4K edits, dark edge-to-edge system bars, and native Gallery video picking. Push to GitHub and run `.github/workflows/build-android-apk.yml` to compile and download `RemixLab-Android-APK`.
