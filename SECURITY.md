# Security Policy

## Supported version

Security fixes target the latest version on the default branch.

## Reporting a vulnerability

Do not publish sensitive vulnerability details in a public issue. Use the repository owner's private security reporting channel when available.

Include:

- Affected commit or version.
- Reproduction steps.
- Expected and actual behavior.
- Security impact.
- A minimal test file when file parsing is involved.

## Trust model

Presentation Remote opens the selected PPTX or PDF in the presenting computer's browser. The distributed HTML does not upload that file to a server or send the original file to the phone. **A paired phone is a data recipient and a controller**, not a passive display.

- Pair only trusted devices. Exchange the offer and reply privately, before projecting or sharing a screen. QR and manual codes can include network details. Never put real codes, addresses, confidential slides or notes in an issue or test recording.
- WebRTC DataChannels carry commands, pointer updates and state, including the file name, type, slide position, slide count and timer. Presenter View starts on by default. The phone requests current/next previews and current PowerPoint speaker notes as text, even if the notes panel is collapsed or the computer is showing a black screen. Previews target a width of 420 px. A PPTX preview can fall back to SVG containing slide text and embedded images, so do not assume all previews are flattened or low resolution.
- Turning off Presenter View under **More** stops new requests from that phone. It is not host-side access control and cannot recall delivered data. The standard phone UI requests the current and next slides, but the paired browser can request any slide by index.
- For confidential material that cannot be shared with a second device, present without pairing. Disconnect before loading a private replacement deck. The app does not persist slide content or pairing data in browser storage. It can remember display, language, vibration and motion preferences.
- The published app uses manual signaling, `iceServers: []` and no external STUN/TURN service. Its `connect-src 'none'` policy does **not** block WebRTC peer traffic. Keep pairing explicit and avoid silent fallback to network services. There are no runtime CDN, analytics, remote font or automatic update requests.
- The optional development server is different. `start-dev.bat` can download cloudflared, create a temporary Cloudflare Quick Tunnel and use a same-origin signaling endpoint. It relaxes the development response to `connect-src 'self'` and temporarily holds offers and answers in memory. Use synthetic data, keep the tunnel URL private and stop the server after testing. Do not distribute the development response.

A standalone HTML file is executable code. Obtain it from a trusted source and verify release checksums when available. The build pins embedded dependencies and records asset hashes in the generated dependency manifest.

Both variants use `'wasm-unsafe-eval'` to compile the bundled PowerPoint fallback renderer. JavaScript `'unsafe-eval'` remains disabled and `connect-src 'none'` still applies.

## Input files

The optional PowerPoint compatibility and speaker-note checks share a ZIP reader. It limits the directory to 4,000 entries and reads up to 32 MiB per expanded part and 256 MiB across both checks, including repeated reads. It checks stored and inflated lengths against the directory. These limits cover the optional checks only. Renderer memory, decoded images and the DOM can consume additional memory.

A local presentation can be untrusted. When changing an importer:

- Validate type, size, and structure before expensive processing.
- Avoid unbounded allocation or recursion.
- Handle malformed data without exposing stack traces to users.
- Release Blob URLs, workers, canvas resources, and large buffers.
- Make destructive transformations reversible where practical.
- Never upload a selected file unless the product explicitly requires it and the user is clearly informed.

## Dependency review

Before adding or upgrading a package:

- Confirm the package identity and exact version.
- Review its license and required notices.
- Inspect the browser bundle and package scripts.
- Confirm every runtime support asset is embedded.
- Rebuild with a clean cache.
- Test with the network disabled.
