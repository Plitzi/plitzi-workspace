---
'@plitzi/cli': patch
---

## Projects and self-hosting

- **A project's scripts carry no flags of Node's.** `plitzi create` wrote Node's preload and a `--watch-path` for each
  folder into every `package.json`: unreadable, and left behind when Plitzi's changed. The scripts name a command now,
  and what Node has to be told is Plitzi's to know: `plitzi-server start`, `plitzi-server dev`, with `--inspect` for a
  debugger, `plitzi-server start --production` and `plitzi-server author`. The command is `@plitzi/sdk-server`'s, so a
  deployment installed without its development packages has it, and nothing in it needs a POSIX shell. A script nobody
  changed is brought up to date by `plitzi upgrade --write`; one you made yours is left as it is, and
  `--take script:start:dev` replaces it.
- **A folder of your own can restart the server while you develop**: `plitzi-server dev --watch src/panels`, as many as
  you need. The folders Plitzi has are watched when they are there, so `plitzi runtime add` no longer touches
  `package.json`.
- **A save in `src/adapters/` no longer authors the space again** besides restarting the server.
- `plitzi-server` refuses a flag it does not know rather than passing it on: `start --prod`, mistyped, would have served a
  development server. The project's own arguments go after `--`.
