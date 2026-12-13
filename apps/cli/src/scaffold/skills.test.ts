import { posix } from 'node:path';

import { describe, expect, it } from 'vitest';

import { skillFiles } from './skills';

/** The relative links of a markdown file: `[text](path#anchor)`, without the anchor; URLs and same-page anchors aside. */
const linksOf = (markdown: string): string[] =>
  [...markdown.matchAll(/\]\(([^)\s]+)\)/g)]
    .map(match => match[1].split('#')[0])
    .filter(target => target !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(target));

/** Paths that exist in the workspace these skills are written in, and in no project they are copied into. */
const WORKSPACE_ONLY = /(?:^|[\s`(])(?:docs\/(?:en|rfc)\/|examples\/|plitzi-workspace\/)/;

/**
 * What an agent spends reading each file, in tokens — about four characters each, for English prose and code alike.
 *
 * A budget per kind of file: a skill's entry point is read every time, so it is a core — what it is for, the few rules
 * that go wrong most, and a table that routes each task to the one file it needs (a small model has to fit
 * it beside its work — `docs/en/agent-tooling.md`); a reference is read only when the task names its subject, so it covers one subject. `authoring-errors.md` is the
 * one page searched rather than read — by the code in brackets — and has no budget.
 */
const tokensOf = (text: string): number => Math.ceil(text.length / 4);

const budgetOf = (path: string): number | undefined => {
  // Room for a first-timer's way in — the project made, served, changed, checked — beside the rules and the routes.
  // Raised to 1900 for `--reason`, said whole (which commands, where it is read), with nothing cut to fit: a skill's
  // rule shortened is an agent's mistake later (the maintainer: skills are precise first).
  if (path.endsWith('/SKILL.md')) {
    return 1900;
  }

  if (path.endsWith('/CHEATSHEET.md')) {
    return 2500;
  }

  if (path.endsWith('/authoring-errors.md')) {
    return undefined;
  }

  // The lead's half is read once a run, by the strongest model of it, and what it gets wrong — a scope measured short,
  // a line nothing proves — is paid in every task's round (three of five rounds were the scope's). Raised for agents held
  // (the maintainer: the lead looks and allows an agent its harness keeps ending — a run's keeper started eight 4379 times).
  if (path.endsWith('/runs-lead.md')) {
    return 5000;
  }

  // A reference's rules are read whole and acted on: one cut to fit (an example, the case that goes wrong) is an
  // agent's mistake later — the room is for clarity, never for more subjects in one file.
  if (path.includes('/reference/')) {
    return 3500;
  }

  return path.includes('/recipes/') ? 1500 : undefined;
};

describe('the skills a project carries', () => {
  const files = skillFiles();
  const pages = Object.entries(files).filter(([path]) => path.endsWith('.md'));

  it('are copied whole', () => {
    expect(pages.map(([path]) => path)).toEqual(
      expect.arrayContaining([
        '.claude/skills/plitzi-authoring/SKILL.md',
        '.claude/skills/plitzi-authoring/reference/authoring-errors.md',
        '.claude/skills/plitzi-cli/SKILL.md'
      ])
    );
  });

  it('link only to files that travel with them', () => {
    const broken = pages.flatMap(([path, content]) =>
      linksOf(content)
        .map(target => posix.normalize(posix.join(posix.dirname(path), target)))
        .filter(target => !Object.hasOwn(files, target))
        .map(target => `${path} → ${target}`)
    );

    expect(broken).toEqual([]);
  });

  it('name no file that only the workspace has', () => {
    const named = pages.flatMap(([path, content]) =>
      content
        .split('\n')
        .filter(line => WORKSPACE_ONLY.test(line))
        .map(line => `${path}: ${line.trim()}`)
    );

    expect(named).toEqual([]);
  });

  it('keep each file within what an agent should spend reading it', () => {
    const over = Object.entries(files).flatMap(([path, content]) => {
      const budget = budgetOf(path);
      const tokens = tokensOf(content);

      return budget !== undefined && tokens > budget
        ? [`${path}: ${String(tokens)} tokens, over ${String(budget)}`]
        : [];
    });

    expect(over).toEqual([]);
  });

  /**
   * The skills format allows a description of 1,024 characters: a harness may cut a longer one, or refuse the skill. The
   * description is what decides whether the skill is loaded at all, so it is the one text that may not be cut.
   */
  it('describe themselves within the 1,024 characters the format allows', () => {
    const over = pages
      .filter(([path]) => path.endsWith('/SKILL.md'))
      .flatMap(([path, content]) => {
        const front = /^---\n([\s\S]*?)\n---/.exec(content)?.[1] ?? '';
        const folded = /(?:^|\n)description:[ \t]*(?:>-?)?([\s\S]*?)(?=\n[a-z-]+:|$)/.exec(front)?.[1] ?? '';
        const description = folded.replace(/\s+/g, ' ').trim();

        return description.length > 1024 || description === ''
          ? [`${path}: ${String(description.length)} characters`]
          : [];
      });

    expect(over).toEqual([]);
  });
});
