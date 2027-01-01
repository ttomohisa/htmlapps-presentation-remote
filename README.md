# Presentation Remote

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-presentation-remote/)

Use your phone to control PowerPoint (.pptx) or PDF slides on your computer.

[Open in your browser](https://ttomohisa.github.io/htmlapps-presentation-remote/) · [Download](https://github.com/ttomohisa/htmlapps-presentation-remote/releases/latest) · [日本語版 README](README.ja.md)

![A PowerPoint presentation with thumbnails on the left, the current slide in the center, and presentation controls and a timer on the right.](assets/screenshot-en.png)

[See the start screen on a phone](assets/screenshot-mobile-en.png)

Current release: **v1.1.6** · [Changelog](CHANGELOG.md)

## Features

- Change slides, jump to a slide number, blank the screen, or move a pointer with your finger. On supported phones, tilt the phone to move the pointer.
- **Presenter View** shows the current and next slides on your phone. PowerPoint speaker notes keep the line breaks you entered with Shift+Enter. You can expand the notes and adjust the text size (11–19 px).
- Check elapsed time, time remaining and overtime on either device. You can also present from the computer alone.
- Screen readers identify the current slide or PDF page, the pairing dialog and the phone controls in Japanese or English.

## How to use

Open the same version on both devices. Connect them to the same Wi-Fi or another network that allows direct communication. **QR and pairing codes can contain network details. Pair only with a trusted device, before projecting or sharing your screen.**

1. **Computer:** Choose or drop your file. For PowerPoint, open **Compatibility check** under the slide. Select any flagged slide number to review it.
2. **Computer:** Select **Connect phone** to display the connection QR code.
3. **Phone:** Choose **Use as phone remote**. Scan the computer's QR code with the in-app camera. If the code spans several frames, keep the camera in place while they cycle.
4. **Computer:** Select **Scan phone reply QR**. Once the camera preview appears, select **Show reply QR** on the **phone** and hold the phone screen up to the computer's camera.
5. **Computer:** If you want to time your talk, select **Start talk** before **Start presentation**. Only the slide goes fullscreen. You can also start the timer from **More** on the phone.

**No camera?** Copy the connection code from the computer to the phone. Select **Use connection info**, then **Show reply QR** to generate the reply, even for manual pairing. Expand **Copy the reply code for your computer** on the phone. Paste the latest reply code on the computer and select **Apply reply**. Transfer both codes privately.

### During a talk

- **Phone:** Tap **Next** or **Previous**, swipe horizontally, or tap the slide number to jump. **More** lets you turn off swipe navigation until the next page load.
- **Pointer:** In motion mode, calibrate the pointer before moving it. Freeze and resume it as needed. You can adjust sensitivity, dead zone and stabilization.
- **Command feedback:** **Applied on PC** means the computer finished processing the command. If the connection drops or no confirmation arrives within 10 seconds, you'll see **Could not confirm**. The app won't resend automatically. Check the computer before trying again: the command may already have taken effect.
- **Timer:** In **Presentation timer** on the computer or **More** on the phone, choose **No limit**, a preset or a whole number from 1 to 180 minutes, then select **Apply**. The main timer button on the computer switches between **Start talk**, **Pause** and **Resume**. **Reset** clears elapsed time, as does changing decks. Both keep the time limit. Slides still work after time runs out.
- **Computer:** **Black screen** hides the slide. **Pointer** shows or hides the pointer. A check mark means the option is on. These controls do not stop the phone from receiving previews or notes.
- **Computer shortcuts:** Right, Down, Page Down or Space advances. Left, Up or Page Up goes back. Home and End jump to the first and last slides. B toggles a blank screen, F toggles fullscreen and Esc exits fullscreen. Shortcuts pause while a dialog or interactive control is in use.
- **Finish:** Choose **More → Back to pairing** on the phone to disconnect. Reloading the computer's page clears the deck, connection and timer settings. If Back restores the previous deck from browser memory, pair the phone again.

### Troubleshooting

- **Can't pair?** Open **Technical connection details** to check connection candidates and attempts. Guest Wi-Fi, client isolation, VPNs and firewalls can block a direct connection even on the same Wi-Fi. Check whether your network permits traffic between devices. On Android 17 or later, also check Chrome's Nearby devices permission if listed.
- **Lost the connection?** Keep presenting on the computer. If the phone doesn't reconnect automatically, select **Reconnect** and pair again.
- **Changed files?** The phone stays paired. When the computer starts opening a replacement, the phone clears the old slides and notes. Slide controls become available once the new deck is ready. If the replacement won’t open, choose another file on the computer; there’s no need to pair again.
- **Missing a preview or notes?** If **Retry previews / notes** appears, tap it to request just the failed items. Content that already loaded stays in place.

## Privacy and networking

- **The original file** opens in the computer's browser. The app neither uploads it to a server nor copies it to your phone.
- **The paired phone** communicates directly with the computer over WebRTC. The devices exchange commands, pointer updates and presentation state, including the file name, type, slide number, slide count and timer.
- **Presenter View is on by default.** The phone receives previews of the current and next slides, plus the current PowerPoint slide’s speaker notes as text, even when collapsed. Previews are usually small images. A PowerPoint preview can instead be an SVG containing slide text and images.
- Turning off Presenter View under **More** stops new requests on that phone. It cannot recall content already delivered. **Changing decks keeps the phone connected.** Disconnect before opening a private file. If the content cannot be shared, present without pairing.
- The distributed app exchanges pairing information through QR codes or manual codes. It uses no signaling server and no external STUN or TURN servers. The hosted version downloads the initial HTML. The app makes no runtime CDN or analytics requests.
- The browser can save language, Presenter View, note text size, vibration and motion pointer preferences. The app doesn't save decks, previews, notes or pairing codes in browser storage.

## Browser support

Use a current version of Chrome or Edge on the computer. Both browsers need WebRTC DataChannels for pairing. Use HTTPS and grant the required permissions for camera and motion controls. Camera, motion sensors, vibration, screen wake lock and fullscreen support vary by browser and operating system, including on Safari and Firefox.

## Limitations

- Each file can be up to 150 MiB (shown as 150 MB). Large or complex presentations can still run out of memory.
- If **Compatibility check** reports an incomplete scan, check warnings and speaker notes in PowerPoint before presenting. The slides remain available when only this check fails.
- The computer generates thumbnails for the first 80 PowerPoint slides or 32 PDF pages. You can still open later slides or pages by number.
- PowerPoint slides are static. Animations, video and audio don't play. Fonts, shapes and charts may differ from PowerPoint. Try exporting to PDF for a closer match. PDF mode doesn't show PowerPoint speaker notes.

## Single HTML and offline use

Unzip the download and open either `index.html` (standard) or `index.self-extract.html` (self-extracting). Each works on its own in a browser that supports gzip decompression. Presenting on the computer works offline. Phone control still needs a network path between devices. Both variants include the PowerPoint compatibility renderer.

When the saved HTML opens directly (`file://`) in a WebKit browser such as Safari, the embedded PDF reader can run on the main thread. Large PDFs may make the controls slower to respond. Try a current Chrome or Edge browser on the computer, or use the hosted version.

Select **?** to open **How to use & notes**. Close it with **×**, Esc or a click outside. At the end of Help, **About this app** shows the version, UTC build time, source address and license notices offline, even when the footer is hidden at widths of 820 px or less. **Copy version info** copies only public build details. It excludes your input and filenames.

## Development and build

From a source checkout on Windows, run `build-standalone.bat` with PowerShell and `tar.exe` available. The first build downloads packages pinned in `dependencies.json` and caches them for reuse. Edit `src/index.template.html` and rebuild to produce `dist/index.html` and `dist/index.self-extract.html`.

Run the repository checks in PowerShell. Refresh the tracked HTML from the build before running the separate Node.js tests (Node.js 18 or newer):

```powershell
.\scripts\check-repository.ps1
Copy-Item dist/index.html presentation-remote.html
node scripts/test-all.mjs
```

- With Playwright and Chromium installed, run `node scripts/v110.browser.cjs` after building to test pairing, the timer and the QR scan guide with a synthetic PDF. Run `node scripts/mobile-footer.browser.cjs` for the responsive layout. See the [offline checklist](https://github.com/ttomohisa/htmlapps-presentation-remote/blob/main/VERIFY_OFFLINE.md).
- Merging a new version into `main` builds the two HTML files, the ZIP and `SHA256SUMS.txt` for GitHub Releases. The release workflow checks that the new tag points to the tested commit. It leaves an existing complete release unchanged.
- Use `node scripts/sync-review.browser.cjs`, `node scripts/visual-review.browser.cjs`, `node scripts/notes-review.browser.cjs` and `node scripts/dialog-review.browser.cjs` to check deck replacement, PDF fitting, notes and dialog behavior. Set `APP_HTML` to test a particular built HTML file; the default is `dist/index.html`.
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
