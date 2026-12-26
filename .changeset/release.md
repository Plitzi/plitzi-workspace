---
'@plitzi/cli': patch
---

## Builder

- **A space's own tests hold back what visitors get, not what the team saves.** Saving a version no longer fails because
  a test does: the version is kept, and the list of versions says whether its tests pass. **Publish** and merging a
  branch wait for them, played on exactly what goes out — the version, or the branch joined with the draft.
- The publish sheet, **Save version**, a branch's card and its review show how the tests go as they are played, name the
  one that fails and what it found, and play them again.
- **Publish anyway…** and **Merge anyway…** go on without them, once the person writes why: the space's activity keeps
  their words.
- Where a domain always shows an environment's latest version, saving one there publishes it, so it waits for the tests
  as a publish does.

## CLI

- `plitzi space snapshot` keeps the version whatever its tests come to, and says how they stand.
- `plitzi space publish`, and a snapshot a domain would show at once, wait while the tests are played.
  `--despite-tests "<why>"` goes on without them.

## MCP

- `plitzi_publish` and `plitzi_branches` (`merge`) answer `SPACE_TESTS_PLAYING`, `SPACE_TESTS_FAILED` or
  `SPACE_TESTS_NOT_RUN` when the tests hold them back, and take `despiteTests`: why the person goes on without them.
  `compare` says how the tests stand on the branch joined with the draft (`tests`).

## Shared

- `@plitzi/sdk-shared/spaceTests`: how a space's tests stand on one content of it (`TestsStanding`), read and said the
  same way everywhere; `failuresOfProblems` says the tests written wrong, each once and by its title.
  `SPACE_TESTS_STANDING` says it live on the space's channel.
