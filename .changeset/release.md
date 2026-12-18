---
'@plitzi/cli': patch
---

## Builder

- **Following stops when the person moves on their own**: scrolling the canvas (a wheel, a finger, a key that moves the
  page), pressing in it, or opening another page took the canvas from under the follow, which pulled it back the moment
  whom it followed moved. Each of these now stops the following, as Escape and the bar's Stop do.
