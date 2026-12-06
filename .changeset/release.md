---
'@plitzi/cli': patch
---

A screenshot says what it is of to the browser service, so its log names the space rather than the renderer.

## MCP

- **`ScreenshotInput.subject`** — what a capture is of (`space 22 (main)`), sent to the browser service for its log
  alone: the page's address names only the renderer, the same for every space, so a slow or re-taken capture could not
  be told apart. `plitzi_screenshot`'s captures send `space <id> (<environment>), agent look`. Optional: a service
  without it ignores the field, and the log then names the address's host.
