# Verify Presentation Remote offline and on a local network

Run both checks on the **distributed** app, not the development server. Record the browser, OS, language, viewport, app version and UTC build time from **? → How to use & notes**. Repeat in Japanese and English with both `index.html` and `index.self-extract.html`. Use a synthetic PPTX with distinct speaker notes and a PDF with at least three pages. Never include real slides, pairing codes, network addresses or screenshots of pairing data in a report.

## 1. One computer, no network

1. Save each HTML file in a separate empty folder. Use a fresh browser profile with extensions disabled, disconnect from the network, and open the file directly (`file://`). A modern browser with gzip decompression support is required. The self-extracting wrapper must open the same app without fetching another file.
2. Watch the browser's Network and Console panels during startup and the following actions. Expect local files and in-memory data/blob resources. There should be no remote requests, including for fonts, workers, scripts, analytics or APIs. The production document keeps `connect-src 'none'`. This check alone does **not** prove that WebRTC is absent.
3. Check the title, language switch and **?** at desktop and narrow widths. There should be no header version, redundant privacy badge or second hero title. Check that file selection is usable without dragging and that only the desktop layout offers drag instructions.
4. Open Help. With the page behind it stationary, scroll the Help body to the final app information and check version, MIT, UTC build time and third-party notices. Compare the version and timestamp with the generated build metadata. Verify Close, Esc and backdrop dismissal separately, including after switching languages. The page should scroll again after dismissal.
5. Open the PPTX. Check thumbnails, current slide, **Compatibility check**, slide number entry and keyboard navigation. Try blanking the screen (B), fullscreen (F) and leaving fullscreen (Esc). Check that **Start presentation** is independent of **Start talk**. Set a time limit, start, pause, resume and reset the timer.
6. Replace the deck with the PDF. Confirm the new page count and content, no stale slides or blank overlay, elapsed time reset and time limit retained. Check fonts and non-Latin text without missing resource requests. Try an invalid file and a file over 150 MB; check the error and recovery with a valid file. The console may log the expected parse error.
7. Reload. The deck, notes, connection and timer should not return. Only lightweight preferences such as language may remain.

## 2. Two devices, direct communication

Offline mode or disabling the network can block the connection itself. Restore a trusted local network that allows devices to reach one another. Use the same build on both devices. For camera or motion testing, use a trusted HTTPS origin, not plain HTTP over a LAN. A hosted page needs an initial download. To test without internet access, serve the files over trusted local HTTPS or use saved files and the manual codes where supported.

1. Before projecting, choose **Connect phone** on the computer and **Use as phone remote** on the phone. Allow camera access and scan all frames on the computer with the phone. On the computer select **Scan phone reply QR**. Once the camera is ready, select **Show reply QR** on the phone and scan the reply with the computer.
2. Repeat with camera access denied. Privately paste the computer's code into the phone, choose **Use connection info**, then **Show reply QR**. Paste the reply code into the computer and choose **Apply reply**. Check both manual fields remain accessible on a small screen.
3. Check that the published app uses manual signaling and `iceServers: []`, with no configured external STUN/TURN or signaling service. Inspect WebRTC activity separately from HTTP requests. Commands and state (including file name, type and slide position) cross devices. The original PPTX/PDF does not.
4. With a fresh phone profile, verify that Presenter View starts on. Check current/next previews and current PPTX speaker notes, including with the notes panel collapsed. Change note size, turn Presenter View off under **More** and advance: new preview and note requests should stop while commands continue. Re-enable it and replace the PPTX with the PDF. Old previews and notes should disappear. PDF mode has no PowerPoint notes.
5. Check **Next**, **Previous**, swipe navigation, slide jumps, blanking, the pointer and timer. Confirm **Applied on PC** follows processing on the computer. If an operation is unconfirmed, inspect the computer before retrying; do not expect automatic resends. Rotate the phone: the informational footer should be hidden but the navigation and tool buttons must remain reachable.
6. Interrupt only the peer connection. The computer must remain usable. Check recovery, **Reconnect** if needed, and **Technical connection details** on a failed connection. The diagnostics must not print raw IP addresses. If preview transfer alone fails, **Retry previews / notes** should keep the items that succeeded.
7. End with **More → Back to pairing**. Close both pages and remove synthetic files. Report real-device camera, sensor, wake lock and vibration checks separately from desktop emulation.

## Development exception

`start-dev.bat` can fetch cloudflared and open a temporary Cloudflare Quick Tunnel. Its development server permits same-origin requests and temporarily stores WebRTC offers and answers in memory. It is not an offline test and is not how pairing works in the distributed HTML.
