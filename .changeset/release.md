---
'@plitzi/cli': patch
---

A server in a reproducible image names its SDK's files by their content.

## The SDK's `?v=` and every static file's ETag come from the file's content

- **A release reaches the browser.** The SDK's URLs were named by `plitzi-sdk.js`'s modification time, and an image
  built reproducibly (`SOURCE_DATE_EPOCH=0`, BuildKit's `rewrite-timestamp`) gives every file the same one: every
  release served `plitzi-sdk.js?v=0`, `immutable` for a year, so a browser kept the SDK it had and the new server's
  pages failed to hydrate against it. The `?v=` is now read off the content of the SDK's files, once a process.
- **A changed file is never answered 304.** `serveStatic`'s ETag was the file's mtime and size: a changed file of the
  same length kept its ETag in such an image. It is the file's content hash (`fileVersion`, `@plitzi/sdk-kernel/http`),
  kept while the file's mtime and size stay as they were.
