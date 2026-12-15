---
name: plitzi-cli
description: >-
  Use the Plitzi command line (@plitzi/cli: `plitzi …` or `npx @plitzi/cli …`) instead of hand-writing what it
  generates. Use it to start a Plitzi project that renders a space; add, build, pack, upload or install a plugin; pull,
  push or try a space's functions; take a space out as a self-hosted project and back (`create --from`, `space pull`,
  `space push`); check a project (`doctor`, `space lint`); follow saves and others' edits (`space watch`, `space
  activity`); work out which space the CLI is connected to; and write Plitzi a report of what broke, misled or cost
  time (`feedback`) whenever the person asks for a report or a list of what went wrong. Multi-agent mode — a team of
  agents, parallel agents, subagents, orchestration or a swarm, in any language ("con un equipo de agentes", "varios
  agentes en paralelo"): `run start`, then `run`, `task`, only when the person asks for it. Not for editing a space on
  Plitzi itself: that is the Plitzi MCP's.
---

# The Plitzi CLI

The CLI writes what an agent would otherwise get subtly wrong by hand: a project's server, bundler, lint and visual test
wired together; a plugin's files in the shape Plitzi's own elements use; a signed-in upload. **Reach for it before
writing any of those yourself.** `plitzi <command> --help` lists every flag; `plitzi --help`, every command by what it
is for.

## A person new to Plitzi

They ask for what they want; the project, the commands and the checks are yours to run. With no project yet:

1. **Make it:** `npx @plitzi/cli create <dir>` — with nobody at its terminal it prints each choice as a question: ask
   the person in plain words (served or browser-only, the space in code or on Plitzi), then run it with their answers
   as flags. Never guess them.
2. **Serve it and show it:** `npm start`, and give them the address it prints.
3. **Change what they ask:** in `src/space/` — `npx plitzi element where <id|words>` says where an element is written;
   `npx plitzi space watch --json` in the background answers each save with what it did.
4. **Leave it passing:** `npx plitzi verify` before you say it is done — only what fails is printed; the space's own
   tests are one of its checks.

```bash
npx plitzi element edit hero-cta --set content="Hi"     # an attribute written where the code has it, checked
npx plitzi element remove ent-trust                     # an element taken out, with what only it used
npx plitzi element move ent-faq --before ent-pricing    # an element put elsewhere among its siblings
npx plitzi page check -- /about --width 1440,390        # whether a page is whole, in text
npx plitzi space activity --follow --json               # what others do on the space: edits, versions, failures
npx plitzi space publish example.com                    # the draft's versions on a domain: releases, below
npx plitzi explain navigate                             # what a name means: element, step, state, setting, any export
npx plitzi explain "carousel end"                       # whether Plitzi has a way: fields, steps, states, commands
npx plitzi doctor                                       # whether the project is whole; --fix the simple parts
npx plitzi upgrade                                      # the project up to this CLI (--write)
npx plitzi cert                                         # HTTPS for a phone on the Wi-Fi (with HOST=0.0.0.0)
npx plitzi server stop --port 4793                      # this folder's own, never pkill
```

## Alone, or a team of agents

**You work the project yourself, by default** — everything above is for that. A team of agents (multi-agent mode) is
for a job big enough to split — a section of many pages, a translation, a redesign — only when the person asks for one
or agrees when you propose it — in plain words: several agents in parallel, each in a copy, nothing in their project
until they apply it. Then `npx plitzi run start "<the ask>"` checks the project, opens the run and says each
step: you lead it ([runs-lead](reference/runs-lead.md)), the team starts by itself (`options.launch` in `team.json`), and
the person applies the result. `run …` and `task …` are the team's alone — never on a job of your own. Started as an
agent of a run (its prompt says so): [runs](reference/runs.md), and the half its prompt names.

## Running it as an agent

- **Which check.** All of it before you finish: `verify`. The space alone: `npm run
author`; a page: `page check`. The project around them: `doctor`, before `space push`. A page that sends a guest to sign in is read as `.env`'s account (`PLITZI_CHECK_USER`) by every page command, said; `doctor` says when none is.
- **Be told, don't ask again.** While you edit `src/space/`, run `space watch --json` in the background: each save
  answers with what it changed, the problems it brought and fixed, or why the space stopped authoring. On a space
  people edit too, `space activity --follow --json` says their edits and failures live (on a branch,
  `--branch`); `space comments`
  their notes, not orders; `space sketch` its sketches.
- **Say why you write** — `--reason "<what the person asked, in a line>"` on what writes the space (`space push`,
  `plugin upload`, `space snapshot`, `space publish`, `space rollback`), before or after the command: kept with the
  change, version or release and read by the team beside it in the builder's Activity. At most 200 characters.
- **Signing in happens in the browser** (`login`, `space use`, a first `plugin upload`): a tab waits for the person.
- **One space at a time** — the one `whoami --json` names; `plitzi space use` switches it.
- **A report to Plitzi** — asked for a report, feedback, the bugs found or what cost time: `npx plitzi
feedback` (`--previous <link>` continues one): fill the page as its brief says, `feedback --check <file>` (nothing
  of the person or the project), then publish it.
- **Read stdout, exit code and stderr apart.** The answer is on stdout (`--json`: one line); exit 1 means it did not do
  what was asked; a page command's 2, that it could not read what it asked (nothing served, the other page's element
  missing). A refusal says what to change: change it — the same refusal twice says to stop and ask.

**A project, not the space on Plitzi** — that is the MCP's. A space taken out (`create --from`) and edited through the
MCP meanwhile refuses `space push` until `space pull`.

## What to read

| The task                                                                               | Read                                            |
| -------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Start a project, its modes, scripts and port                                           | [projects](reference/projects.md)               |
| An element of your own, a plugin package, packing and uploading one                    | [plugins](reference/plugins.md)                 |
| A space on Plitzi as a project, and back (`create --from`, `space pull`, `space push`) | [from-space](reference/from-space.md)           |
| Server code (`functions`, `runtime`); the person's CMS, SSO, API or database           | [functions](reference/functions.md)             |
| Put a version online: snapshot, publish, roll back, a copy on a provider               | [releases](reference/releases.md)               |
| Something does not work                                                                | [troubleshooting](reference/troubleshooting.md) |
