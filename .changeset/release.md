---
'@plitzi/cli': patch
---

## Node

- **Node 24.24.0 at least** (`^24.24.0 || >=26.15.0`, `NODE_RANGE`): December's security release fixes 17 issues, four
  high — an HTTP/2 stream reset that crashes a server (CVE-2026-143941), a TLS 1.2 renegotiation that keeps
  `socket.authorized`, and llhttp, undici and OpenSSL. Every project the CLI makes, every package that runs in Node and
  the examples ask for it, CI runs it (`.nvmrc`), and `plitzi doctor` warns of 24.22.1 now as `node-unpatched`, saying
  `nvm install 24.24.0`.

## Builder

- **Sketches, a first look** (RFC 0022): an entry of the sidebar beside the map that draws, in the canvas's place and
  with both sidebars kept, a free surface of pages made of the space's own elements and design — dragged, resized and
  lined up with guides, undone, nudged from the keyboard. It changes nothing of the space, and until sketches are
  stored by the platform each is kept in the browser it was made in.
