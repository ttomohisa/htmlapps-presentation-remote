# Presentation Remote

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-presentation-remote/)

Use your phone to control PowerPoint (.pptx) or PDF slides on your computer.

[Open in your browser](https://ttomohisa.github.io/htmlapps-presentation-remote/) · [Download](https://github.com/ttomohisa/htmlapps-presentation-remote/releases/latest) · [日本語版 README](README.ja.md)

![A PowerPoint presentation with thumbnails on the left, the current slide in the center, and presentation controls and a timer on the right.](assets/screenshot-en.png)

[See the start screen on a phone](assets/screenshot-mobile-en.png)

Current release: **v1.1.3**. The [changelog](CHANGELOG.md) lists work in progress under Unreleased.

## Features

- Change slides, jump to a slide number, blank the screen, or move a pointer with your finger. On supported phones, tilt the phone to move the pointer.
- **Presenter View** shows the current and next slides on your phone. You can expand PowerPoint speaker notes and adjust the text size (11–19 px).
- Check elapsed time, time remaining and overtime on either device. You can also present from the computer alone.

## How to use

Open the same version on both devices. Connect them to the same Wi-Fi or another network that allows direct communication. **QR and pairing codes can contain network details. Pair only with a trusted device, before projecting or sharing your screen.**

1. **Computer:** Choose or drop your file. Open **Compatibility check** under the slide and select a flagged slide number to review it.
2. **Computer:** Select **Connect phone** to display the connection QR code.
3. **Phone:** Choose **Use as phone remote**. Scan the computer's QR code with the in-app camera. If the code spans several frames, keep the camera in place while they cycle.
4. **Computer:** Select **Scan phone reply QR**. Once the camera preview appears, select **Show reply QR** on the **phone** and hold the phone screen up to the computer's camera.
5. Once connected, select **Start presentation** on the **computer** for fullscreen. Select **Start talk** separately to start the timer.

**No camera?** Use the manual fields instead. Paste the computer's connection code into the phone, select **Use connection info**, then **Show reply QR** to generate the reply code. Paste the phone's reply code into the computer and select **Apply reply**. Transfer both codes privately.

### During a talk

- **Phone:** Tap **Next** or **Previous**, swipe horizontally, or tap the slide number to jump. **More** lets you turn off swipe navigation until the next page load.
- **Pointer:** In motion mode, calibrate the pointer before moving it. Freeze and resume it as needed. You can adjust sensitivity, dead zone and stabilization.
- **Command feedback:** **Applied on PC** means the computer finished processing the command. If the connection drops or no confirmation arrives within 10 seconds, you'll see **Could not confirm**. The app won't resend automatically. Check the computer before trying again: the command may already have taken effect.
- **Timer:** Set a time limit on the computer or under **More** on the phone, then select **Apply**. Choose **No limit**, a preset, or a whole number from 1 to 180 minutes. You can pause, resume or reset the timer. Slides don't stop at zero. Changing decks resets elapsed time but keeps the time limit.
- **Computer shortcuts:** Right, Down, Page Down or Space advances. Left, Up or Page Up goes back. Home and End jump to the first and last slides. B toggles a blank screen, F toggles fullscreen and Esc exits fullscreen. Shortcuts pause while a dialog or interactive control is in use.
- **Finish:** Choose **More → Back to pairing** on the phone to disconnect. Reloading the computer's page clears the deck, connection and timer settings.

### Troubleshooting

- **Can't pair?** Open **Technical connection details** to check connection candidates and attempts. Guest Wi-Fi, client isolation, VPNs and firewalls can block a direct connection even on the same Wi-Fi. Check whether your network permits traffic between devices. On Android 17 or later, also check Chrome's Nearby devices permission if listed.
- **Lost the connection?** Keep presenting on the computer. If the phone doesn't reconnect automatically, select **Reconnect** and pair again.
- **Missing a preview or notes?** If **Retry previews / notes** appears, tap it to request just the failed items. Content that already loaded stays in place.

## Privacy and networking

- **The original file** opens in the computer's browser. The app neither uploads it to a server nor copies it to your phone.
- **The paired phone** communicates directly with the computer over WebRTC. The devices exchange commands, pointer updates and presentation state, including the file name, type, slide number, slide count and timer.
- **Presenter View is on by default the first time.** The phone also receives low-resolution images of the current and next slides and the current slide's speaker notes, even when the notes panel is collapsed. Turning off Presenter View under **More** stops new requests. It cannot recall content already delivered. If you can't share this content, present from the computer without pairing.
- The distributed app exchanges pairing information through QR codes or manual codes. It uses no signaling server and no external STUN or TURN servers. The hosted version downloads the initial HTML. The app makes no runtime CDN or analytics requests.
- The browser can save language, Presenter View, note text size, vibration and motion pointer preferences. The app doesn't save decks, previews, notes or pairing codes in browser storage.

## Browser support

Use a current version of Chrome or Edge on the computer. Both browsers need WebRTC DataChannels for pairing. Use HTTPS and grant the required permissions for camera and motion controls. Camera, motion sensors, vibration, screen wake lock and fullscreen support vary by browser and operating system, including on Safari and Firefox.

## Limitations

- The limit is 150 MB per file. Long or complex presentations can still run out of memory.
- PowerPoint slides are static. Animations, video and audio don't play. Fonts, shapes and charts may differ from PowerPoint. Try exporting to PDF for a closer match. PDF mode doesn't show PowerPoint speaker notes.

## Single HTML and offline use

Unzip the download and open either `index.html` (standard) or `index.self-extract.html` (self-extracting). Each works on its own. Use a browser that supports decompression of embedded data. You can present on the computer without internet access by opening the saved file directly (`file://`). If a browser restricts local file loading and the slides don't open, try a current Chrome or Edge browser, or use the hosted version. Phone control still needs a network path between devices.

Select **?** to open **How to use & notes**. Close it with **×**, Esc or a click outside. **About this app** at the end shows the version, MIT license and UTC build time. Expand **Full license text** or **Third-party libraries and licenses** to read the notices offline. The page footer is hidden on phones.

## Development and build

From a source checkout on Windows, run `build-standalone.bat` with PowerShell and `tar.exe` available. The first build downloads packages pinned in `dependencies.json` and caches them for reuse. Edit `src/index.template.html` and rebuild to produce `dist/index.html` and `dist/index.self-extract.html`.

Run the repository checks in PowerShell. Refresh the tracked HTML from the build before running the separate Node.js tests (Node.js 18 or newer):

```powershell
.\scripts\check-repository.ps1
Copy-Item dist/index.html presentation-remote.html
node scripts/test-all.mjs
```

- With Playwright and Chromium installed, run `node scripts/v110.browser.cjs` after building to test pairing, the timer and the QR scan guide with a synthetic PDF. Run `node scripts/mobile-footer.browser.cjs` for the responsive layout. See the [offline checklist](https://github.com/ttomohisa/htmlapps-presentation-remote/blob/main/VERIFY_OFFLINE.md).
- With GitHub Pages configured to use GitHub Actions, the Pages workflow checks the build and publishes `dist/` on pushes to `main` or manual dispatch.
- **Development only:** `start-dev.bat` uses a temporary Cloudflare Quick Tunnel and a development server to exchange pairing data. This differs from manual pairing in the distributed app. Don't expose real presentations or connection codes.

[Contributing](https://github.com/ttomohisa/htmlapps-presentation-remote/blob/main/CONTRIBUTING.md)

## License and third-party notices

Copyright © 2026 ttomohisa · [MIT License](LICENSE)

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| qrcode-generator | 1.4.4 | MIT | QR code generation for direct pairing |
| jsQR | 1.4.0 | Apache-2.0 | QR code decoding fallback |
| @aiden0z/pptx-renderer | 1.2.4 | Apache-2.0 | Primary PPTX parsing and browser rendering |
| pptx-svg | 0.6.5 | MIT | PPTX compatibility fallback |
| pdfjs-dist | 6.3.289 | Apache-2.0 | PDF parsing and Canvas rendering |

See [third-party notices](THIRD_PARTY_NOTICES.md) for bundled library and font licenses.
