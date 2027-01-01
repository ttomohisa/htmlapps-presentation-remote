# APP_SPEC.md — Presentation Remote

## 1. Product summary

Presentation Remote opens a local `.pptx` or `.pdf` on the presenting computer and lets another browser, typically a smartphone, control the presentation through a direct WebRTC DataChannel connection.

The core product promise is:

> Open the deck. Pair the phone. Present without uploading the file.

The application is account-free. The original file stays on the computer. A trusted paired phone receives presentation state, including the file name, and can control the presentation. Presenter View also requests current/next slide previews and PowerPoint speaker notes. See sections 10 and 15 for the data boundary.

## 2. Release target

- Version: `1.1.6`
- One-file readable build: `dist/index.html`
- One-file self-extracting build: `dist/index.self-extract.html`
- Japanese and English in the same HTML.
- Intended hosting: GitHub Pages or another static host, while still supporting direct `file://` opening for the core presenter flow.

## 3. Primary flows

### Presenter / host

1. Open the app on the computer.
2. Drop or choose a `.pptx` or `.pdf` file.
3. The app parses the file locally and shows the slide/page count. **Compatibility check** below the slide is collapsed by default. It flags detected PowerPoint limitations; PDF mode shows a local-rendering notice.
4. Review slides with the thumbnail rail and keyboard controls.
5. Press `スマホを接続 / Connect phone`.
6. The app starts the canonical serverless QR WebRTC host flow.
7. On the phone, open the same tool, choose `スマホで操作 / Use as phone remote`, and scan the host connection QR.
8. On the computer, select `スマホの返答QRを読み取る / Scan phone reply QR`. Wait for the camera preview, then select `返答QRを表示する / Show reply QR` on the phone and scan the phone screen with the computer. If cameras are unavailable, exchange the connection and reply codes manually in the same order.
9. Use Presenter View on the phone to see the current slide, the next slide and collapsible speaker notes while keeping next/previous, blank screen, direct slide selection, timer state, and touch or motion pointer controls available.
10. For timing, select `本番開始 / Start talk` on the computer first or use **More** on the phone. Select `プレゼン開始 / Start presentation` on the computer to put only the slide stage into fullscreen; this requires a computer-side user gesture.

### Smartphone / joining device

1. Open the same HTML / hosted tool.
2. Choose `スマホで操作 / Use as phone remote`.
3. The canonical QR pairing UI starts the joining-device scanner.
4. After connection, the pairing UI collapses and Presenter View is shown by default.
5. The current slide is shown larger, the next slide smaller, and speaker notes are collapsible. Presenter View can be disabled from **More** to return to the simple remote.
6. Use large previous / next controls and switch the pointer between touch and motion control as needed.
7. If the peer disconnects, the remote shows a reconnect/disconnected state without affecting the computer's locally loaded deck.

## 4. File input

Accepted:

- `.pptx`
- `.pdf`

Maximum accepted file size: 150 MiB (157,286,400 bytes; displayed as 150 MB). Reject larger files with a local validation message before parsing.

Changing the source is a hard state boundary:

- Increment the source generation token.
- Revoke old Blob URLs.
- Release old PPTX package/object URLs.
- Clear thumbnails, compatibility results, current index, and presentation state.
- Ignore stale async parse/render results.

Notify the paired phone as soon as an accepted replacement starts loading. Until a deck is ready, do not display the previous title, slide numbers, previews or notes, or accept slide commands as if the previous deck were still open. A failed parse leaves both sides without a deck; selecting a valid file restores normal operation without re-pairing. Canceling the file picker does not start a replacement.

No persistence of the selected file. Reloading the page clears the deck. When the browser suspends the page in its back/forward cache, keep the current deck and slide in memory. Release the camera, wake lock and peer connection. On restoration, allow fresh pairing; never reopen the camera automatically. A final unload still releases the deck. Replacing a deck does not disconnect the paired browser.

## 5. PPTX renderer

The primary PPTX renderer is pinned `@aiden0z/pptx-renderer@1.2.4`, using its standalone browser ESM bundle embedded into the generated single HTML. It parses OOXML entirely in the browser and renders the presentation as HTML / SVG / Canvas DOM. No document-conversion service or runtime CDN is allowed.

The primary path is chosen specifically for PowerPoint-oriented visual fidelity. Expected coverage includes:

- slide → layout → master background/template inheritance,
- seven-level OOXML text/style inheritance and embedded-font handling,
- preset/custom shapes, connectors and recursive group transforms,
- SmartArt cached/fallback data,
- tables, images, gradients, patterns and effects,
- supported charts via the renderer's bundled ECharts runtime,
- the OOXML theme/color pipeline.

Japanese text rendered with a Latin Office theme face must prefer the theme's East Asian/Jpan face when available, while preserving explicit custom fonts. Theme lookup must follow the renderer model's per-slide `slideToLayout → layoutToMaster → masterToTheme → themes` maps; `PresentationData` has no singular `theme` property. Office theme UI family labels such as `メイリオ 見出し` / `メイリオ 本文` must resolve to the actual Meiryo family instead of being passed to CSS as nonexistent font-family names. PowerPoint SVG-only pictures that store only an `asvg:svgBlip` relationship must be promoted to a resolvable picture relationship before the primary renderer handles the node.

The previous pinned `pptx-svg@0.6.5` + embedded Wasm path remains available as a compatibility fallback. If the primary renderer fails during PPTX parsing/building, the app retries the same local ArrayBuffer with `pptx-svg`; the compatibility panel must make that fallback visible. A failure of both renderers is a PPTX engine failure.

For the primary renderer, slide DOM is rendered at its intrinsic PowerPoint size and wrapped in an application-owned frame. Presentation Remote scales that frame uniformly to the stage (and independently for thumbnails) rather than forcing a small target width into the renderer. Refit must occur after resize/fullscreen changes to avoid text/layout drift.
Thumbnail CSS must only size the application-owned preview root (`> svg` / `> canvas`) and must not apply width/height overrides to nested SVG elements emitted by the renderer.

The high-fidelity renderer mutates slide nodes while resolving placeholder inheritance, so Presentation Remote must not call it concurrently against the same `PresentationData`. Initial current-slide rendering completes before thumbnail generation begins. Later renders pass through an app-owned priority gate that serializes renderer calls and always services presenter/main-slide work before the next background thumbnail job.

Renderer resources are lifecycle-bound to the loaded deck: active slide handles, thumbnail handles, charts/fonts owned by those handles, and shared media Blob URLs must be disposed/revoked when the file changes or the page exits.

Known presentation-time limitations:

- Animations and transitions are rendered as a static slide.
- Audio is not played by Presentation Remote.
- Video uses renderer-provided poster/fallback representation rather than presentation playback.
- PowerPoint remains the reference renderer; exact pixel parity is not promised.

The primary browser ESM bundle must not fetch its own dependencies at runtime. Optional PDF.js fallback inside the PPTX renderer is disabled; the application's separate embedded PDF.js pipeline continues to handle `.pdf` files. The existing `pptx-svg` fallback also remains fully embedded.

## 6. PPTX compatibility check

After PPTX parsing show a compact compatibility summary:

- Slide count
- Primary or fallback renderer in use
- Detected unsupported/limited feature categories and rendering errors, when available
- A list of affected slide numbers when feasible
- Recommendation to export to PDF when visual fidelity matters more than editability/structure

Compatibility checking is advisory and does not block presentation. Translate warnings in the current UI language, including after a language switch. File-wide warnings have no slide jump.

The compatibility and speaker-note readers share one ZIP directory and one read budget per deck. Match the embedded renderer's limits of 4,000 entries, 32 MiB per expanded part and 256 MiB in total. Count repeated reads, validate stored lengths and stop deflate as soon as the declared size is exceeded. If these optional checks cannot finish, keep the rendered deck usable and warn that checks or notes may be incomplete.

## 7. PDF handling

PDF files are parsed locally with embedded PDF.js and rendered page-by-page to Canvas. The PDF bytes never leave the presenting browser. The PDF.js worker is also embedded in the standalone HTML.

- On direct `file://` loads in Apple-vendor WebKit, preload the embedded worker module for PDF.js to run on the main thread. This avoids the nested Blob Worker import that can stall local PDFs. Large files may temporarily slow the UI. Keep the normal embedded worker route for hosted pages and other browsers.
- No external PDF service is used.
- Page count comes from PDF.js (`PDFDocumentProxy.numPages`).
- Pages and thumbnails are rendered to local Canvas elements. Fit the page to the available stage in both dimensions without changing its aspect ratio, including in fullscreen and on a 320 px viewport. Limit backing-canvas allocation separately from its displayed size.
- `useWasm: false` avoids hidden runtime WASM fetches; system fonts are allowed as a local fallback.

## 8. Presentation controls

Computer:

- Previous / next buttons
- Thumbnail selection: list all slide/page numbers. Generate images for up to the first 80 PPTX slides or 32 PDF pages. Later items remain selectable. Name the group, buttons and number field by document type in the current language. Update PDF placeholders on language changes. Mark exactly the current thumbnail with `aria-current` and discard results from superseded jobs.
- Direct slide/page number input
- Start fullscreen
- Toggle blank screen
- Toggle pointer visibility
- Keep connection status next to **Connect phone**. Show measured latency when available. **Black screen** and **Pointer** expose their pressed state with a check mark and `aria-pressed`.
- A separate **Presentation timer** shows the active action (**Start talk**, **Pause** or **Resume**), **Reset** and the time limit. Starting fullscreen does not start the clock.
- Keyboard:
  - Right / Down / Space / PageDown: next
  - Left / Up / PageUp: previous
  - Home: first
  - End: last when known
  - B: blank screen
  - F: start/exit fullscreen when browser policy permits
  - Escape: browser fullscreen exit

Phone:

- Large previous and next zones/buttons
- Current slide/page and total
- Elapsed presentation time
- A bottom action bar for blank screen, pointer and More
- Direct slide/page selection
- Touchpad pointer mode
- Motion pointer mode using Device Orientation
- Pointer recenter / motion calibration
- Motion Freeze / Resume, sensitivity, dead-zone and stabilization controls
- **More → Swipe navigation**: turn horizontal navigation gestures on/off without changing buttons or direct slide selection

## 9. Pointer

Version 0.6.1 and later provide two phone-side pointer modes while the host remains the owner of normalized coordinates in `[0,1] × [0,1]`.

Touch mode:

- Finger movement sends relative `pointer-delta` packets over the lossy pointer DataChannel.
- The host applies pointer sensitivity and clamps the resulting coordinates.

Motion mode:

- Uses `DeviceOrientationEvent` on the phone. Platforms such as iOS that expose `requestPermission()` must receive permission from a direct user gesture.
- A secure context is required; the development Quick Tunnel exists in part so the sensor path can be tested on a real phone over HTTPS.
- The current phone orientation is explicitly registered as the presentation-screen center. Screen orientation changes invalidate the calibration.
- Sensitivity controls angular range, dead-zone suppresses very small motion, and Off / Standard / Strong stabilization applies low-pass smoothing.
- Freeze stops motion updates without hiding the laser pointer; Resume recenters to the current phone direction to avoid a jump.
- Motion sends the latest normalized position as `pointer-absolute`, not an accumulated delta, so dropped or reordered packets do not create pointer drift.
- Direction contract after center calibration: physically aiming the phone right/left/up/down must move the pointer right/left/up/down. The final screen-coordinate mapping deliberately inverts the raw calibrated yaw/pitch deltas to match observed Device Orientation direction on phones.
- If yaw/alpha is unavailable, the app falls back to screen-plane tilt values.

For both modes:

- Pointer stream is `ordered:false, maxRetransmits:0`.
- Stale pointer packets may be dropped under backpressure.
- Control/state channel remains reliable and ordered.
- The host renders a non-interactive laser-dot overlay above the slide.

## 10. WebRTC pairing

Reuse `components/webrtc-qr-pairing.html` and its dependency configuration.

- Fully serverless manual QR signaling. When a QR code is enlarged, the first Escape closes only the enlargement; the current QR code and pairing dialog remain available.
- `iceServers: []`.
- No configured STUN or TURN servers, WebSocket or signaling API in the distributed app.
- Same-LAN direct connectivity is expected.
- Three DataChannels:
  - `presentation-control`: `{ ordered: true }` for reliable state, commands and heartbeat messages
  - `presentation-pointer`: `{ ordered: false, maxRetransmits: 0 }` for latency-sensitive pointer movement
  - `presentation-preview`: `{ ordered: true }` for Presenter View requests, speaker notes, status and preview image chunks
- Preview transfer must not share the ordered control queue, so navigation commands are never delayed behind image chunks.
- Preserve the canonical component's full ICE gathering guard, delayed Answer generation, retry cleanup, diagnostics, camera fallback and manual code fallback. On the phone, the reply field is read-only and offers copying; the computer accepts pasted replies. After three failed automatic retries the manual **Show reply QR** action must be enabled again. Stale attempts must not enable the button during a newer attempt.

Pairing/privacy wording must be precise:

- Pair privately before projecting or sharing the screen. QR and manual codes can contain network details. Only pair with trusted devices. The original presentation file stays on the host computer.
- Control, pointer, timer and presentation state messages, including the file name, type, slide position and count, cross devices directly over WebRTC.
- With Presenter View enabled (the initial default), the paired browser additionally requests current/next previews and current PowerPoint speaker notes as text. Neither a collapsed notes panel nor a black screen prevents transfer. The standard phone UI selects these slides; the host does not restrict the paired browser to these indexes. Turning off Presenter View stops new requests on that phone; it is not host-side access control.
- Hosting the initial page is separate from pairing. Production pairing uses no signaling server.

## 11. State protocol

Protocol v4 JSON messages use three purpose-specific DataChannels. Unknown message types are ignored.

The reliable ordered `presentation-control` channel carries host state, commands and heartbeat messages. Host -> remote state snapshot:

```json
{"type":"state","v":4,"hostSession":"host-session","revision":12,"phase":"ready","index":4,"total":18,"title":"demo.pptx","kind":"pptx","deckRevision":3,"blank":false,"pointer":true,"elapsedMs":321000}
```

`phase` is an additive v4 field: `ready` means the deck can be controlled; `loading`, `error` and `empty` mean it cannot. A snapshot without `phase` is treated as the legacy ready state. Non-ready snapshots carry no file name or kind, `index: 0` and `total: null`. Show a localized status rather than treating those fields as slide 1 of an unknown deck. They do **not** signal a disconnected phone.

`deckRevision` changes whenever the host source deck changes. The remote must discard cached previews, speaker notes and partial preview assemblies when a new revision is observed.

Remote -> host commands include a per-client session ID and monotonically increasing sequence number:

```json
{"type":"command","v":4,"clientSession":"phone-session","seq":21,"command":"next"}
{"type":"command","v":4,"clientSession":"phone-session","seq":22,"command":"goto","index":4}
```

The host acknowledges sequenced commands and must not execute a sequence number twice for the same client session. Common tap commands are also debounced briefly on the phone to suppress accidental double taps.

Both peers exchange heartbeat messages on the control channel:

```json
{"type":"ping","id":"session:7"}
{"type":"pong","id":"session:7"}
```

The measured round-trip time is advisory UI only; a missing heartbeat contributes to the reconnecting state but never pauses the local presentation. A matching pong on the active control channel during the grace period restores the connection indicator and cancels the pending timeout. Pongs from a superseded channel must not revive it.

The lossy `presentation-pointer` channel carries relative touch movement or the latest absolute motion-pointer position:

```json
{"type":"pointer-delta","dx":0.012,"dy":-0.004,"hostSession":"pc-session","deckRevision":2}
{"type":"pointer-absolute","x":0.62,"y":0.41,"hostSession":"pc-session","deckRevision":2}
```

Pointer messages carry the current host session and deck revision; stale stamped moves and moves arriving on superseded channels are ignored. Older peers without these fields remain supported, but use the same version on both devices for deck-scoped pointer protection. Pointer messages are deliberately lossy. If the pointer channel buffer is backed up, stale motion packets may be dropped rather than increasing latency.

Presenter View uses the ordered `presentation-preview` DataChannel for its request/response path. The reliable `presentation-control` DataChannel is intentionally kept free for commands, state synchronization and heartbeat traffic. The remote requests at most the current and next slide that are missing from its cache:

```json
{"type":"preview-request","v":4,"requestId":"3-4-abc","revision":3,"indexes":[4,5],"notesIndex":4}
```

The host immediately returns a small progress status, then speaker-note text and, for each requested preview, metadata followed by chunked image data. Raw image chunks are limited to 8 KB before base64/JSON encoding. The target preview width is about 420 px. WebP is preferred with JPEG fallback. If rasterization fails, PPTX previews can use SVG, which may retain text and embedded images rather than only small raster pixels. For PPTX, the host first snapshots the same high-fidelity DOM/SVG/Canvas renderer used by the PC presenter and thumbnail views. Existing rendered current/thumbnail DOM is reused when possible; otherwise the same renderer is scheduled at low priority. Canvas layers and local Blob-backed picture resources are flattened into the snapshot before encoding. The older `pptx-svg` renderer is only the final compatibility fallback. All preview stages have finite timeouts so the phone cannot remain in a permanent loading state.

```json
{"type":"preview-notes","v":4,"requestId":"3-4-abc","revision":3,"index":4,"kind":"pptx","text":"Speaker note text"}
{"type":"preview-meta","v":4,"id":"preview-id","requestId":"3-4-abc","revision":3,"index":4,"mime":"image/webp","width":420,"height":236,"bytes":18234,"total":2}
{"type":"preview-chunk","v":4,"id":"preview-id","requestId":"3-4-abc","revision":3,"index":4,"seq":0,"data":"...base64..."}
```

The phone keeps up to four previews and four note entries in separate caches. Disabling Presenter View stops further preview requests and releases cached Blob URLs. A source-deck revision mismatch causes incoming preview data to be ignored.

For PPTX, the host generates Presenter View previews from the primary `@aiden0z/pptx-renderer` output first. The current presenter DOM and already-rendered thumbnail DOM are preferred because they are the same visual path the user sees on the PC. If neither exists yet, the host performs a low-priority render with the same presentation model and renderer. The DOM snapshot is made self-contained, including Canvas content and Blob-backed local pictures, before it is rasterized to the 420 px transfer image. Only if this high-fidelity path fails does the host lazily initialize the already bundled `pptx-svg` compatibility renderer. Speaker notes are extracted locally by following the slide relationship to `notesSlide` and reading the `body` placeholder. Keep paragraph breaks and explicit DrawingML line breaks (`a:br`, entered with Shift+Enter) in their original order. For PDF, previews are rendered from the local PDF.js document and the UI explicitly states that PowerPoint speaker notes are not available.

## 12. Async phases

Presenter phase:

- `empty`
- `loading`
- `ready`
- `error`

Pairing phase is owned by the reusable WebRTC component and exposed in a separate status region.

Remote phase:

- `idle`
- `pairing`
- `connected`
- `disconnected`

## 13. Layout and UX

Desktop presenter layout:

- The header shows the localized app title, target language and a separate **?** Help button, not the version. Keep both controls available at narrow widths.
- The initial view has one short introduction, without a duplicate hero heading or standalone privacy badge. Hide the introduction once a deck opens. Offer desktop file selection and drag/drop.
- The desktop footer shows the app version, MIT License and a link to the source repository.
- After file load: left thumbnail rail, central slide stage, right compact control/status column.
- The right column must remain compact and should not stretch to the entire document height.
- Connection and presentation actions remain visible near the stage.

Smartphone layout:

- Keep the phone remote action and file picker accessible without desktop drag instructions. Hide only the informational footer at phone sizes.
- If used as remote, show the remote surface as the primary page and hide presenter-only sections.
- Presenter View is enabled by default: current slide larger, next slide smaller, speaker notes collapsible.
- **Next** remains the dominant target and **Previous** remains available but smaller. Presenter information must not displace these primary controls.
- The Presenter View toggle lives in **More** and immediately restores the simple remote when disabled.
- On narrow portrait phones, the persistent tool bar remains reachable at the bottom and content must reserve enough safe-area space.
- On short landscape screens, the tool bar moves to a compact right-side vertical rail so the preview area and navigation stay within one viewport.
- Pointer touchpad is adjacent to pointer controls when the pointer is enabled.
- Safe-area padding is required.

Help dialog:

- The native Help modal has a viewport-bounded height with dynamic viewport and safe-area support. Its heading and Close button remain visible while only the Help body scrolls.
- The document root and body do not scroll while any native modal is open. Dismissal removes that CSS-only lock without changing page scroll position or dialog handlers.
- Keep the original-file boundary and direct WebRTC disclosure in Help. End with localized **アプリ情報 / About this app** (round information icon), the configured version, MIT license and actual UTC build time from `BUILD_MANIFEST.generatedAtUtc`. Keep the app license and third-party notices readable offline in both standalone variants.
- Close, Escape and backdrop dismissal remain available. For Help and the phone slide selector, a click or tap must begin and end outside the dialog to dismiss it. Dragging across its edge does not dismiss it. The closed Help dialog stays hidden.
- Verify Japanese and English at desktop, narrow-phone and short 393×252 viewports: read the final Help item, keep Close visible, reject outside scroll movement, then dismiss and reopen; normal page scrolling must resume after dismissal.

## 14. Accessibility

- All controls have accessible names.
- The header language button shows the target language as `EN` / `JA`, with its accessible name and tooltip localized to the current UI language. Help and Close also have localized names/tooltips.
- Visible keyboard focus.
- Dialog focus is restored when closed.
- Status changes use polite live regions.
- Reduced-motion disables decorative transitions.
- Remote next/previous controls are buttons, not gesture-only hit targets.
- Do not rely on color alone for connected/disconnected state.

### Navigation and recovery reliability

- Each main-slide render captures its source, slide index and navigation generation. Results from earlier navigation or another deck must never replace the newest slide; stale renderer handles and canvases are released.
- Deck cleanup detaches old resources synchronously before asynchronous PDF destruction. A late parse result is disposed without assigning it to the current deck. Replacement clears the actual blackout overlay as well as its state.
- An open phone jump sheet preserves numeric input across periodic state refreshes. Opening it again or receiving a new deck revision resets the draft. Stable state updates do not rebuild the numbered button grid or disturb keyboard focus.
- Direct navigation accepts only a whole slide number within the known deck range (1–999 when unknown). Input errors are localized and exposed through native field validation; host commands are independently checked.
- Presentation hotkeys do not intercept an open dialog, an interactive/editable target, a handled event, a modified key or IME composition.
- When visible current/next previews or current-slide notes fail, a localized retry button requests failed content through the existing open preview channel. It retains successful caches and unrelated errors. It is disabled while visible work is pending, while reconnecting/disconnected, or when the preview channel is unavailable.
- Explicit retry clears only failed visible entries, discards their partial assemblies and starts a fresh finite attempt. Partial success does not extend the 30-second deadline. Late packets from an earlier attempt cannot overwrite retry results. No protocol, permission, persistence or networking service is added.

## 15. Privacy and CSP

No runtime CDN, analytics, telemetry, external font, API request, or hidden network dependency.

Production standalone HTML keeps `connect-src 'none'`. PDF.js runs entirely from embedded script/worker blobs and does not require a network connection.

Both standalone variants must allow the embedded PowerPoint fallback WebAssembly module to compile. The self-extracting loader preserves the app's `'wasm-unsafe-eval'` permission without enabling JavaScript `'unsafe-eval'`.

The development server is a deliberate exception: while serving `dist/index.html`, it rewrites only the development response to `connect-src 'self'` so the browser can exchange WebRTC Offer/Answer JSON with the development signaling endpoint. The PC uses loopback HTTP; the phone opens the same development app through a temporary trusted HTTPS Quick Tunnel so camera APIs remain available. Production HTML remains unchanged.

WebRTC peer-to-peer DataChannels are the only intentional cross-device data path after pairing. The file itself stays on the computer, but the phone receives its name and the state, previews and notes described in section 10. Do not treat CSP or the phone’s Presenter View preference as a guarantee that slide content stays on one device.

## 16. Persistence

Persist only lightweight preferences:

- Language
- Presenter View enabled/disabled state and note text size
- Existing remote vibration/motion-pointer preferences

Do not persist:

- Presentation file bytes
- Slide text/content
- WebRTC SDP/candidates/session data
- Presentation timer state
- Swipe navigation choice: in-memory only, on for each new page load, retained across reconnects, language changes and deck replacement

## 17. Acceptance criteria

- The repository follows the template source/build layout.
- `src/index.template.html` is the only app implementation source unless explicitly split later.
- WebRTC pairing reuses the canonical component and pinned QR dependencies.
- A simple PPTX containing text, basic shapes and images can be opened and navigated locally.
- Compatibility warnings are shown for detected advanced content.
- A PDF can be parsed and rendered locally with embedded PDF.js without upload.
- A paired phone can move next/previous, blank/unblank, jump to a known slide, and move the pointer.
- Presenter View shows current/next previews and PPTX speaker notes without sending the source deck file to the phone.
- Presenter View can be disabled without reducing the usability of the simple remote.
- At approximately 390×844 portrait and 844×390 landscape, Presenter View does not introduce horizontal scrolling or hide the dominant Next control behind fixed UI.
- Disconnecting the phone does not stop or clear the computer presentation.
- Fullscreen starts only from a computer user gesture.
- Both desktop and smartphone layouts are usable at 360 px width.
- No runtime HTTP/API/CDN dependency is present.
- Build metadata and help copy describe peer-to-peer transfer accurately.

## PDF font resources

The production build embeds PDF.js packed CMaps and standard-font files from the pinned `pdfjs-dist` package. `useWorkerFetch` is disabled and a custom `BinaryDataFactory` resolves those files from `StandaloneAssets`, preserving the no-runtime-network contract while supporting PDFs that depend on non-embedded standard fonts or CID CMaps.

## Development pairing

`start-dev.bat` builds `dist/index.html` and starts a loopback PowerShell development server. It also starts a development-only Cloudflare Quick Tunnel and injects its temporary HTTPS origin into the development response. The phone therefore runs in a secure context and can use camera / QR APIs. The PC creates a one-time room URL/QR, and the local server relays only WebRTC offer/answer descriptions in memory. The selected PPTX/PDF is never posted to the signaling endpoint. The production standalone HTML does not include this signaling service or tunnel and keeps the two-way serverless QR flow.

## Presenter preview reliability requirements (v0.8.4)

- Preview Base64 encode/decode functions used by Presenter View MUST exist in the Presenter View application scope. Helpers private to the embedded-asset loader IIFE are not callable from the preview receiver.
- Receiving a valid `preview-meta` followed by chunks MUST either complete the image assembly or surface an error; chunk decode failures may not be silently converted into an indefinite loading state.
- Presenter View request scheduling MUST NOT depend on a separately lagging global `state.role`; remote connectivity plus an open transport channel are the authoritative prerequisites. Preview serving may use the receive callback role directly.
- The unresolved-preview attempt key/clock MUST be committed before transport lookup. A missing transport may schedule retries, but those retries MUST NOT reset the 30-second failure deadline.
- A host that cannot serve a request yet MUST acknowledge the request with progress or resynchronize deck state; it MUST NOT silently discard a request because the deck is still loading or the requested deck revision is stale.
- Request-send time and host-progress time MUST be tracked separately. Sending a retry must not count as remote progress or postpone the no-response timeout.
- A preview request with no usable response MUST transition to a visible failure state within a finite interval; v0.8.4 caps one unresolved request set at 30 seconds.
- A repeated `preview-request` MUST NOT invalidate an already-running preview generation for the same deck revision.
- PPTX preview renderer initialization MUST be shared while it is in progress; duplicate retries must await the same initialization promise.
- Slide rasterization for the same `deckRevision:index` MUST be coalesced while in progress.
- When the dedicated preview DataChannel is already open when application handlers are attached, the join side MUST request previews immediately rather than waiting for a later state sync.
- Deck replacement / cleanup may invalidate in-flight preview work.
- Raw preview chunks MUST remain small enough that their Base64 + JSON representation stays below 16 KB; v0.8.4 uses 8 KB raw chunks.
- Preview generation MUST have finite timeouts. A renderer/image encoder promise may not leave the phone in a permanent loading state.
- PPTX Presenter View previews MUST prefer the same high-fidelity renderer path used by the PC presenter/thumbnail UI. `pptx-svg` is a compatibility fallback, not a parallel default preview renderer.
- When a high-fidelity slide is already rendered on the PC, preview generation SHOULD snapshot that existing DOM to avoid fidelity drift and redundant rendering. If it is not rendered yet, the same high-fidelity renderer SHOULD run through the low-priority render gate.
- DOM snapshotting MUST preserve Canvas output and SHOULD inline local Blob-backed picture resources before rasterization so chart/image layers are not lost in the transferred preview.
- Rasterization failure SHOULD fall back to an SVG preview when a valid PPTX SVG source is available.
- The remote MUST show progress states (requesting, generating, receiving, slow) rather than an undifferentiated permanent loading placeholder.
- Presenter View bulk image transfer MUST use the dedicated preview DataChannel. The control DataChannel remains reserved for commands, state synchronization and heartbeat traffic.
- A failed preview metadata/chunk send MUST be surfaced as a transfer failure; silently dropping a chunk is not allowed.
- A phone may still read legacy preview responses on the control channel. The host ignores preview requests outside the active preview channel. All replies, including progress, notes, metadata and chunks, stay on that same preview channel. Stop the transfer if it closes or is replaced.
- A dedicated preview-channel failure MUST NOT degrade remote navigation/control. Presenter View may become temporarily unavailable while the control channel remains fully responsive.


## PPTX chart initialization compatibility (v1.0.5)

The primary PPTX renderer may initialize embedded charts asynchronously after `renderSlide()` returns. The rendered slide element must therefore be connected to the document and have a real layout size before the application awaits `handle.ready`. Presentation Remote stages the high-fidelity slide DOM in an off-screen, local host first, then waits for readiness, then moves the same element into the visible presentation frame. This applies to both the main presentation surface and thumbnails and does not introduce any network access.

## PPTX text-color compatibility (v1.0.4)

The primary `@aiden0z/pptx-renderer` 1.2.4 browser module is kept pinned and embedded unchanged. Before dynamic import, Presentation Remote applies a narrow in-memory compatibility patch so a resolved paragraph/run text color can take precedence over a shape-level `fontRef` color. This matches PowerPoint behavior for presentations where text color is declared through paragraph `defRPr` and prevents explicit dark/brand text from rendering as theme `lt1` white.

The patch is exact-match and fail-soft: if the pinned renderer source no longer contains the expected expression, the original source is imported and a warning is logged rather than applying a broad transformation.

## WebRTC channel isolation and recovery (v1.0.3)

- `presentation-control` is reserved for commands, state synchronization, hello/ping/pong and acknowledgements.
- `presentation-preview` is the normal transport for Presenter View requests, status, notes and image chunks. Bulk preview image chunks MUST NOT be sent over the control channel.
- The host registers created DataChannels immediately instead of waiting for the `open` callback, allowing the preview scheduler to distinguish an expected-but-still-connecting preview channel from a missing channel.
- A transient or long `disconnected` period may change the phone UI, but MUST NOT discard the PeerConnection or live DataChannel references. Only an actual `failed` / `closed` transport tears down channel references.
- The diagnostic UI retains the last meaningful candidate-pair counters if Chromium removes candidate-pair reports after failure. A route that previously connected must not later be misreported as “no compatible candidate pair was created.”

## WebRTC connection diagnostics (v1.0.1)

Name the pairing dialog from its visible heading. Show localized connection states in the panel and diagnostics, including before pairing starts.

When direct pairing fails after local and remote ICE candidates have been collected, the connection panel must inspect `RTCPeerConnection.getStats()` candidate-pair reports instead of showing only a generic failure message.

The detailed diagnostics must show:

- candidate-pair attempts: total / succeeded / checking / failed
- connectivity-check counters when exposed by the browser: requests sent, responses received, requests received, responses sent
- the selected candidate pair and round-trip time when available
- a plain-language likely-cause message for common failure shapes such as no compatible pair, checks never starting, outbound checks receiving no reply, inbound checks not being answered, and asymmetric connectivity

Diagnostics must not display raw local or remote IP addresses. While ICE is checking, the stats view refreshes periodically and stops polling when the peer connects, fails, or is closed.

## Phone remote UX requirements (v1.0.0)

The phone surface is optimized for use while speaking rather than for configuration.

- **Next** is the largest primary target; **Previous** remains available but visually smaller.
- Horizontal swipes over the navigation area are supported. A gesture must exceed both a horizontal distance threshold and a horizontal-vs-vertical ratio before it becomes navigation.
- **Swipe navigation** is ON for each new page load and can be disabled in **More**. The localized native checkbox remains keyboard-operable and usable while disconnected. This choice stays in page memory across reconnection, language changes and deck replacement; it is never stored or sent to the peer.
- Turning swipe navigation off leaves previous/next buttons and direct slide selection available. Any setting change during a gesture cancels that gesture, even when switched off and back on before pointer release.
- A drag over 12 px suppresses the synthetic/underlying button click for 360 ms, including when swipe navigation is off or its setting changed mid-gesture. Existing 52 px horizontal distance, 1.25 horizontal/vertical ratio and 800 ms duration limits remain unchanged.
- Black screen, pointer and **More** are persistent secondary controls. On narrow portrait phones they remain in the lower action bar; on short landscape phones they move to a right-side vertical rail.
- The pointer panel is hidden unless the pointer is enabled, and exposes Touch / Motion mode tabs.
- Touch mode keeps the drag touchpad and one-tap recenter action.
- Motion mode requests Device Orientation permission from a user gesture when required, requires a secure context, and exposes explicit center calibration, Freeze / Resume, sensitivity, dead-zone and Off / Standard / Strong stabilization.
- The slide counter itself is a direct-navigation affordance. Tapping it opens a modal slide-move sheet; the same action also remains available behind **More**.
- For known deck lengths up to 120 slides, the sheet exposes all slide numbers. For larger decks it exposes compact first/current/last neighborhoods plus direct numeric entry instead of rendering hundreds of buttons. It does not require sending extra slide previews.
- Timer reset and disconnect stay behind **More** so they do not compete with the main navigation targets.
- Previous is disabled on the first slide. Next is disabled on the last slide when the total slide count is known. `sendCommand` independently rejects these boundary commands before command sequence allocation, debounce updates, transport send or success feedback/haptics. Known empty and one-slide decks reject both directions; unknown totals still allow Next. Rejected commands never change the host-owned remote index.
- Presenter View is ON by default and shows the current slide larger than the next slide. Speaker notes are collapsed by default.
- Speaker-note text size is adjustable from 11 to 19 px, persists only in local browser storage, and long notes scroll inside the notes panel instead of growing the whole remote indefinitely. On slide change, the notes panel returns to the top.
- Presenter View may be disabled from **More**; when disabled, preview requests stop and the navigation surface expands back to the simple remote layout.
- Preview traffic uses the dedicated reliable `presentation-preview` DataChannel. The `presentation-control` DataChannel is kept free for commands, state sync and heartbeats so preview transfer cannot delay remote control.
- A successfully sent command receives immediate visual feedback. Optional vibration feedback uses `navigator.vibrate` only when supported and is stored only in local browser storage. Visual/haptic acknowledgement MUST NOT optimistically mutate the current slide index; the remote continues to wait for host state.
- While the phone remote is connected, the app requests Screen Wake Lock when supported. It exposes the current sleep-prevention state, re-acquires the lock after returning to a visible tab, releases it after final disconnect, and degrades without blocking presentation when the API is unavailable or denied.
- A transient WebRTC disconnect enters the existing 8-second recovery state, visibly pauses remote controls, and preserves the local PC presentation. If recovery succeeds, state/previews are resynchronized and controls resume. If the grace period expires, the phone shows a persistent disconnected banner with an explicit **Reconnect** action and clears stale preview cache, but the existing PeerConnection/DataChannel references remain alive until WebRTC reports `failed` or `closed`, so a late ICE recovery can still restore the session without a new QR exchange.
- On narrow phone screens, remote mode reduces surrounding page chrome and hides the footer. Short landscape screens receive a compact layout; dialogs and fixed controls must remain inside the viewport and may not introduce horizontal scrolling.

## WebRTC stability requirements (v0.4.1)

- The application creates separate DataChannels for reliable controls, low-latency pointer updates (relative touch deltas or absolute motion positions), and Presenter View preview/note transfer. Presenter View bulk data must not tunnel over the reliable control DataChannel.
- A UI is considered connected only after the control DataChannel is open.
- Commands include a per-client session ID and monotonically increasing sequence number; duplicate or stale sequence numbers must not execute twice.
- Both peers send heartbeat ping/pong messages and display measured round-trip latency when available.
- A transient `disconnected` state enters an 8-second reconnecting grace window without interrupting the locally running presentation.
- If the same connection recovers within the window, controls are re-enabled and the host sends the complete current presentation state.
- After the grace window expires, the phone shows a disconnected/reconnect UI, but the existing PeerConnection and DataChannel references are preserved until the transport actually becomes `failed` or `closed`, allowing late ICE recovery without forcing a new QR exchange.
- Pointer packets may be dropped when the unreliable pointer DataChannel buffer is backed up; stale pointer motion must not delay control commands.
- The smartphone requests Screen Wake Lock while connected when supported and re-acquires it after visibility restoration.

## Smartphone informational footer

Hide the informational footer at 820px and below. Keep functional navigation and Help accessible at all widths.


## v1.1.0 — confirmed command results, presentation timer and square scan guide

- Control protocol v4 is extended additively with state capabilities `features.commandResults: 1` and `features.timer: 1`. Legacy navigation remains available; a legacy host cannot confirm completion or expose the new timer controls.
- Each supported command includes client session, sequence, host session and deck revision. The host deduplicates the last 64 session/sequence results and replies with `command-result` only after processing/rendering completes. Rejected, failed or superseded operations never report applied. This confirms application processing, not a physical monitor or projector.
- The phone shows Sending / Applied on PC / Could not confirm for the latest operation. A 10-second timeout, send failure, disconnect, host/deck change or negative result is unconfirmed. Late/foreign results are ignored. There is no automatic command resend; an uncertain operation may still have been applied. Immediate button/haptic feedback means sent, not applied.
- The PC timer owns idle/running/paused state, accumulated monotonic elapsed time and duration. Start talk, Pause, Resume and Reset are independent of fullscreen. Opening/replacing a deck resets elapsed/state to idle and retains duration. Reloading does not persist timer state.
- Duration is unlimited (0), preset 5/10/15/20/30/60 minutes, or a validated whole custom 1–180 minutes. Apply commits the edit. Phone drafts survive periodic state updates and unrelated/older command results. Elapsed, remaining and overtime are visible; zero never stops slides. Phone elapsed extrapolates only running snapshots and resynchronizes from PC state.
- Timer controls are available on PC and phone More. Unsupported/disconnected phone controls are disabled. Status is conveyed in words, not color alone; second-by-second clock changes are not live-region announcements.
- Only the QR scanner guide changes geometry: centered equal width/height at 76% of the smaller displayed frame dimension, including rotation/resize. Camera stream, object-fit and full-video decoder input are unchanged. Resize observation is cleaned up on scanner stop.

## Responsive shell acceptance

- At 320px, 360px and 390px in both languages, the language and Help controls must remain fully visible without horizontal scrolling. The header has no version or shield badge.
- Check the app information and license disclosures with both standalone variants, including a short landscape viewport. The desktop footer may repeat the version; the phone remote controls must remain reachable when that footer is hidden.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.5 — Interaction requirements

Phone pairing, slides and presentation controls now have distinct names for assistive technology. Heading levels now follow the structure of the workspace for easier navigation.
