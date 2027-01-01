# Verify Presentation Remote offline and on a local network

Run both checks on the **distributed** app, not the development server. Record the browser, OS, language, viewport, app version and UTC build time from **? → How to use & notes**. Repeat in Japanese and English with both `index.html` and `index.self-extract.html`. Use a synthetic PPTX with distinct speaker notes and a PDF with at least three pages. Never include real slides, pairing codes, network addresses or screenshots of pairing data in a report.

## 1. One computer, no network

1. Save each HTML file in a separate empty folder. Use a fresh browser profile with extensions disabled, disconnect from the network, and open the file directly (`file://`). A modern browser with gzip decompression support is required. The self-extracting wrapper must open the same app without fetching another file.
2. Watch the browser's Network and Console panels during startup and the following actions. Expect local files and in-memory data/blob resources. There should be no remote requests, including for fonts, workers, scripts, analytics or APIs. The production document keeps `connect-src 'none'`. This check alone does **not** prove that WebRTC is absent.
3. Check the title, language switch and **?** at desktop and narrow widths. There should be no header version, redundant privacy badge or second hero title. Check that file selection is usable without dragging and that only the desktop layout offers drag instructions.
4. Open Help. With the page behind it stationary, scroll the Help body to the final app information and check version, MIT, UTC build time and third-party notices. Compare the version and timestamp with the generated build metadata. Verify Close, Esc and backdrop dismissal separately, including after switching languages. Dragging from inside to outside or outside to inside must leave Help open. After dismissal, focus should return to Help and the page should scroll again.
5. Open the PPTX. Check thumbnails, current slide, **Compatibility check**, slide number entry and keyboard navigation. Try blanking the screen (B), fullscreen (F) and leaving fullscreen (Esc). Toggle **Black screen** and **Pointer** and check both the visible marks and pressed states. In **Presentation timer**, apply a limit and check **Start talk** → **Pause** → **Resume** and **Reset**. Confirm **Start presentation** alone does not start timing. Start the timer first, go fullscreen, exit and check elapsed time.
6. Replace the deck with the PDF. Confirm the new page count and content, no stale slides or blank overlay, elapsed time reset and time limit retained. Check fonts and non-Latin text without missing resource requests. Test a 16:9 PDF at 320 px width and in a 1920 × 1080 fullscreen stage: the page must retain its proportions and fit the stage without clipping. Also test a portrait PDF. Try an invalid file and a file over 150 MiB (157,286,400 bytes); check the error and recovery with a valid file. The console may log the expected parse error.
7. In WebKit, open the same local PDF from each saved HTML variant and check that both the first and a later page render. The local Apple-vendor route runs embedded PDF.js on the main thread; controls can be less responsive with large PDFs. Check a standard-font PDF and a non-Latin PDF for blocked font URLs. Repeat on a hosted copy to exercise the normal worker route. Record desktop WebKit automation separately from physical Safari checks.
8. Reload. The deck, notes, connection and timer should not return. Only lightweight preferences such as language may remain. Separately, open a deck, navigate away and go Back. If the browser confirms a history-cache restore (a persisted pageshow), the previous slide must still render; camera and pairing must not restart automatically. If the browser reloads instead, record that as a reload, not a cache-restore test.

## 2. Two devices, direct communication

Offline mode or disabling the network can block the connection itself. Restore a trusted local network that allows devices to reach one another. Use the same build on both devices. For camera or motion testing, use a trusted HTTPS origin, not plain HTTP over a LAN. A hosted page needs an initial download. To test without internet access, serve the files over trusted local HTTPS or use saved files and the manual codes where supported.

1. Before projecting, choose **Connect phone** on the computer and **Use as phone remote** on the phone. Allow camera access and scan all frames on the computer with the phone. On the computer select **Scan phone reply QR**. Once the camera is ready, select **Show reply QR** on the phone and scan the reply with the computer.
2. Repeat with camera access denied. Privately paste the computer's code into the phone, choose **Use connection info**, then **Show reply QR**. On the phone expand **Copy the reply code for your computer**. Copy the read-only value, paste it on the computer and choose **Apply reply**. Check both manual fields remain accessible on a small screen. After invalid input or a retry, the pasted connection code should remain editable. With a valid QR enlarged, press Esc once: the QR shrinks and the same code is still available. Press Esc again to close pairing. Close with Esc or **×** and reopen: the input must be empty. After an initial failure and three failed automatic retries, verify **Show reply QR** is enabled, generates a fresh reply when the network recovers and ignores stale completions.
3. Check that the published app uses manual signaling and `iceServers: []`, with no configured external STUN/TURN or signaling service. Inspect WebRTC activity separately from HTTP requests. Commands and state (including file name, type and slide position) cross devices. The original PPTX/PDF does not.
4. With a fresh phone profile, verify that Presenter View starts on. Check current/next previews and current PPTX speaker notes, including with the notes panel collapsed. Ensure preview progress is translated, not a raw identifier. A PPTX preview can use SVG if rasterization fails. Blanking the computer does not make the remote private. Change note size, turn Presenter View off under **More** and advance: new preview and note requests should stop while commands continue. Re-enable it and replace the PPTX with the PDF. Old previews and notes should disappear. PDF mode has no PowerPoint notes. In a PPTX, compare a note with separate paragraphs and a Shift+Enter break against the text on the phone.
5. Check **Next**, **Previous**, swipe navigation, slide jumps, blanking, the pointer and timer. Confirm **Applied on PC** follows processing on the computer. If an operation is unconfirmed, inspect the computer before retrying; do not expect automatic resends. Rotate the phone: the informational footer should be hidden but the navigation and tool buttons must remain reachable.
6. Cancel the file picker: the current deck must remain usable. Then choose a corrupt file with a valid PDF extension: both devices should clear the old title, slide numbers, notes and previews. The phone should not send slide commands. Open a valid file immediately afterward and verify the new deck can be controlled without re-pairing. In the phone slide selector, test a genuine outside tap and a drag across the edge in each direction.
7. Interrupt only the peer connection. The computer must remain usable. Resume communication during the reconnecting grace period, send a command, and check that both devices still show connected after the old timeout would have elapsed. Check **Reconnect** if needed, and **Technical connection details** on a failed connection. The diagnostics must not print raw IP addresses. If preview transfer alone fails, **Retry previews / notes** should keep the items that succeeded.
8. End with **More → Back to pairing**. Close both pages and remove synthetic files. Report real-device camera, sensor, wake lock and vibration checks separately from desktop emulation.

## Repeat the review regressions against both HTML files

After building, run these commands from the repository root with Playwright and Chromium installed. The sync, notes and dialog scripts use a temporary loopback HTTP server for local pairing; they do not require external signaling. The visual script opens the selected file directly (leave `APP_URL` unset).

```powershell
foreach ($html in 'dist/index.html', 'dist/index.self-extract.html') {
  $env:APP_HTML = $html
  foreach ($test in 'sync-review', 'visual-review', 'notes-review', 'dialog-review') {
    node "scripts/$test.browser.cjs"
    if ($LASTEXITCODE -ne 0) { throw "$test failed on $html" }
  }
}
Remove-Item Env:APP_HTML
```

These checks do not replace a phone-camera scan, a real LAN test or a projector check.

## Development exception

`start-dev.bat` can fetch cloudflared and open a temporary Cloudflare Quick Tunnel. Its development server permits same-origin requests and temporarily stores WebRTC offers and answers in memory. It is not an offline test and is not how pairing works in the distributed HTML.
