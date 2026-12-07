---
'@plitzi/cli': patch
---

A page's pictures can be resized by another service (`images.endpoint`), and only pictures from the hosts in
`images.domains` are sent to be resized.

## Server

- **`images.endpoint`: another service resizes the pictures.** Given, the page server publishes that address for every
  `srcset` (`?url=<picture>&w=<width>`, as `/_plitzi/img` is asked) and fetches, resizes and keeps nothing itself — no
  `sharp`, no `cacheDir`. For a deployment whose page servers should not spend CPU or disk on pictures.
- **A picture from a host not in `images.domains` keeps its own `src`.** Every remote picture was sent to the endpoint,
  which refused the hosts it was not given (403): with `images` on, a picture from any other host showed broken. The
  page now receives the hosts with the endpoint (`imageDomains`) and the `image` element sends only theirs.
  `isAllowedImageHost` moved to `@plitzi/sdk-shared/helpers`, and `isResizableImage` takes the hosts.
