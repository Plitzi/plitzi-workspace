---
'@plitzi/cli': patch
---

## SDK and builder

- **`@plitzi/nexus` 1.5.2**, the store both run on:
  - What a listener writes while another write is being made is no longer lost, and a listener that fails no longer
    keeps the change from the others.
  - The state a site keeps in the browser is not deleted when something fails while it is restored.
  - A page with many elements does less when one of them changes: replacing one item of a map with a thousand paths
    watched takes 60% less, and mounting and unmounting them about half.
  - A plugin that uses the store needs no change. Everything the version fixes is in its
    [changelog](https://github.com/plitzi/nexus/blob/main/CHANGELOG.md).
