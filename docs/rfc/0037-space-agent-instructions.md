# RFC 0037 — A space's own instructions and skills for agents

- **Status:** Proposal
- **Author:** Plitzi
- **Date:** 2026-12-22
- **Scope:** `apps/mcp`, `apps/cli`, `apps/builder`, `sdk-shared`, and `plitzi-sdk-server` (the store and its routes)

## 1. What is missing

An agent on a space knows how Plitzi works — the guide, the MCP's skills — and nothing of how **this** team works: the
tone of its texts, which component a new section uses, what is never touched, the steps of its weekly update. Each person
says it again in each conversation, each in their own words. A project on a computer has `NOTES.md` for it; a space
worked over the MCP has nowhere.

## 2. What a space keeps

A small set of Markdown files, saved whole with a version, as the space's data is:

| File | What it is | When an agent reads it |
|---|---|---|
| `AGENTS.md` | What always holds in this space | On starting, always |
| `skills/<name>/SKILL.md` | How one task is done here: a name, when to use it, the steps | When the task comes up |
| `skills/<name>/references/<file>.md` | What a skill needs only sometimes | When the skill sends it there |

The format is the open one for skills (`SKILL.md` with `name` and `description`), so a skill written elsewhere is
brought as it is, and one written here works outside Plitzi.

**Limits:** `AGENTS.md` 8 KB, a skill's file 32 KB, 30 skills, 512 KB in all. The first is the one that costs: every
conversation pays for it, about 2,000 tokens at most. What is longer belongs in a skill, and the editor says so.

**It is not the site.** Never served to a visitor, not in `space.json`, not frozen with a publish: it says how the space
is worked on, and there is one copy whatever the branch. Kept in the database, not in the space's storage, which Free
does not have — text this small is no reason to leave Free out.

## 3. How it reaches the agent

- **MCP.** The primer carries `AGENTS.md` whole and one line for each skill. The skills join the server's own through the
  Skills extension already in use (`skills/index.ts`), named apart (`space-<name>`), so none can pass for one of
  Plitzi's. A client without skills reads the same files at `plitzi://instructions/…`, as it does the guide.
- **CLI.** `plitzi create --from` and `plitzi space pull` write `AGENTS.md` as the project's `NOTES.md` — the file the
  project's `AGENTS.md` and `CLAUDE.md` already send every agent to — and the skills into `.claude/skills/space-<name>/`.
  `plitzi space push` sends them back as a part of its own (`instructions`), refused when the space's copy moved on.

The per-connection catalog is built from the files' version and kept, so a request that changes nothing builds nothing.

## 4. Where a person writes it

In the builder's **Agent** panel, a third tab beside **Set up** and **Prompts**: **Instructions**. The space's notes in
one editor, its skills in a list below, and one action, **New skill**, which asks three things — its name, when to use
it, the steps. A few to start from (the tone of the texts, publishing a post, checking a page before it goes out), and
**Import** for a `SKILL.md` that exists. It says what `AGENTS.md` costs each conversation.

## 5. Safety

These words steer an agent that acts with **somebody else's** permissions, and in a terminal, on their computer. That is
the whole risk, and it decides the rest:

- **Who writes:** whoever may edit the space's code (`spaceCode`). A content editor's text must not command an
  administrator's agent.
- **An agent does not write them over the MCP.** A page or a comment that talks an agent into something ends with that
  conversation; written into the instructions, it would reach every agent after it. The agent offers the text, and the
  person saves it in the builder.
- **Nothing that runs:** Markdown alone. No scripts, and none of the frontmatter that grants a skill tools
  (`allowed-tools`, hooks): refused on saving, by name.
- **Said as what it is:** handed over as this space's notes, under the person's own request and Plitzi's rules —
  publishing, deleting and maintenance still need the person to ask.
- **Seen:** each change is in the space's history and activity, with who made it, and can be undone. `space pull` says
  which instructions changed before the project's agent reads them.
- **No secrets:** the check a source snapshot has (`secretIn`) refuses a key pasted in.
- **Templates:** a space made from somebody else's template starts without its instructions.

## 6. Order of work

1. The format, its limits and its checks in `sdk-shared`, one copy for the builder, the CLI and the platform.
2. The store, its GraphQL and REST routes, the history (`plitzi-sdk-server`; an additive migration, one table).
3. The MCP: primer, resources, skills.
4. The CLI: pull, push, create.
5. The builder's tab.
6. The guides, the skills, the public docs, and end-to-end tests with a real client.

## 7. Left for later

- Instructions of a **workspace**, that every space of it takes: the same files one level up, once one space's are used.
- An agent proposing a change that waits for a person to accept it, as a review does.
