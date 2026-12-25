import path from 'node:path';

import { blankTemplateFiles, catalogTemplateFiles, emptyTemplateFiles } from '@plitzi/sdk-authoring';

import { ACTIONS_DIR, AUTHOR_FILE, KV_FILE, PLUGINS_DIR, SPACE_DIR } from './paths';
import { SHARE_IMAGE } from './shareImage';

import type { CreateAnswers, ProjectFiles } from './types';
import type { PluginHostOptions } from '@plitzi/sdk-authoring';

/**
 * The space, copied into the project as something the developer can change.
 *
 * Not imported from `@plitzi/sdk-authoring` at run time, and that is the whole point: a project whose space came
 * from a package could only ever render Plitzi's blank space, and the first thing anybody wants is to make it
 * theirs. What lands in `src/space/` is the declaration itself — a tree, some CSS, a palette, a file each — so
 * editing the space is editing this project.
 *
 * It is the same source the platform authors a new space from, so what `plitzi create` starts you with and what
 * signing up gives you cannot come apart.
 */

/**
 * Authors the declaration and says what it found: the check an agent and a person run after every change.
 *
 * It writes nothing — the space is \`src/space/\`, and the server and the browser both author it at boot. Only the
 * server asks for the documents, while developing: it runs this on a save with \`--ipc\`, and is handed them back.
 */
const authorScript = (): string => `import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { authorSpace, planFixes, refusalOf, SpaceRefusedError, SUGGESTIONS_NOTE } from '@plitzi/sdk-authoring';
import { projectSpace } from '@plitzi/sdk-authoring/node';

import type { ProjectSpaceSource } from '@plitzi/sdk-authoring/node';

// \`--json\` answers in one object, for a tool or an agent; otherwise one line on success, the problems on failure.
const json = process.argv.includes('--json');
// \`--ipc\`: the project's server ran this on a save, while developing, and is handed the documents it serves next.
const ipc = process.argv.includes('--ipc');

/** How many of the warnings and suggestions said have one fix \`plitzi space fix\` can write in this source — and the line that says so. */
const fixableHint = ({ space, authoring }: ProjectSpaceSource): string | undefined => {
  let count: number;
  try {
    count = planFixes(space, authoring).fixes.length;
  } catch {
    return undefined;
  }

  return count === 0 ? undefined : \`[fix] \${count} of these have one fix: npx plitzi space fix shows it in your source, --write writes it\`;
};

/** A file's text, or undefined when there is none to read. */
const readOptional = (file: string): string | undefined => {
  try {
    return readFileSync(file, 'utf-8');
  } catch {
    return undefined;
  }
};

/**
 * What of the project is older than the SDK installed: the skill an agent reads, copied from the SDK at one version,
 * and the files the CLI wrote (\`.plitzi/scaffold.json\`) — a newer SDK has what neither taught nor wired. Each version
 * that differs — \`npx plitzi upgrade\` brings both up.
 */
const outdated = (): { skill?: string; files?: string; sdk: string } | undefined => {
  const manifest: unknown = JSON.parse(
    readFileSync(createRequire(import.meta.url).resolve('@plitzi/sdk-authoring/package.json'), 'utf-8')
  );
  const sdk =
    typeof manifest === 'object' && manifest !== null && 'version' in manifest && typeof manifest.version === 'string'
      ? manifest.version
      : undefined;
  const skill = /^version: (.+)$/m.exec(readOptional('.claude/skills/plitzi-authoring/SKILL.md') ?? '')?.[1]?.trim();
  const record: unknown = JSON.parse(readOptional('.plitzi/scaffold.json') ?? 'null');
  const files =
    typeof record === 'object' && record !== null && 'cli' in record && typeof record.cli === 'string'
      ? record.cli
      : undefined;
  if (!sdk || ((!skill || skill === sdk) && (!files || files === sdk))) {
    return undefined;
  }

  return { ...(skill && skill !== sdk ? { skill } : {}), ...(files && files !== sdk ? { files } : {}), sdk };
};

// Read before the space is authored, so the catch below can say what of a refusal \`plitzi space fix\` writes.
let project: ProjectSpaceSource | undefined;
try {
  // The space and what it is checked against — what the server reads too: its plugins' declarations, the built ones'
  // types, the files a provider reads — from the project's root, where its scripts run this. A project laid out where
  // its server would not read it, or a space module that exports none, is refused here, every error said.
  project = await projectSpace();
  const { schema, style, warnings, suggestions } = authorSpace(project.space, project.authoring);
  const behind = outdated();
  if (json) {
    console.log(
      JSON.stringify({
        ok: true,
        pages: schema.pages.length,
        warnings,
        suggestions,
        ...(suggestions.length > 0 ? { suggestionsNote: SUGGESTIONS_NOTE } : {}),
        ...(behind ? { outdated: behind } : {})
      })
    );
  } else {
    for (const warning of warnings) {
      console.warn(\`[author] \${warning.code} · \${warning.message}\`);
    }

    // Not problems: a shorter way to the same page, the one that saves the most elements first.
    for (const suggestion of suggestions) {
      const at = suggestion.at ? \` · \${suggestion.at}\` : '';
      console.warn(\`[suggest] \${suggestion.code} · \${suggestion.message} (saves \${suggestion.saves})\${at}\`);
    }

    // What to do with them, as the MCP says it beside a batch's: the agent's call, a reshape asked first. Under a
    // prefix of its own: a run reads every \`[suggest] \` line as a suggestion a task must read.
    if (suggestions.length > 0) {
      console.warn(\`[suggestions] \${SUGGESTIONS_NOTE}\`);
    }

    // After both: \`plitzi space fix\` writes a warning's fix and a suggestion's alike, where it has one reading.
    const hint = warnings.length + suggestions.length > 0 ? fixableHint(project) : undefined;
    if (hint) {
      console.warn(hint);
    }

    if (behind) {
      const older = [
        behind.skill ? \`the authoring skill is \${behind.skill}\` : '',
        behind.files ? \`its files are from \${behind.files}\` : ''
      ].filter(Boolean);
      console.warn(
        \`[upgrade] \${older.join(' and ')}, and @plitzi/sdk-authoring is \${behind.sdk}: npx plitzi upgrade shows what changes, --write makes it\`
      );
    }

    console.log(
      \`ok · \${schema.pages.length} pages · \${warnings.length} warnings · \${suggestions.length} suggestions\`
    );
  }

  // Last: an open channel keeps this process alive, so it is let go once the documents are on their way.
  if (ipc) {
    process.send?.({ schema, style }, () => process.disconnect?.());
  }
} catch (error) {
  // The message is the whole report — every problem, where it was written and what to change. The stack would only
  // point inside @plitzi/sdk-authoring.
  const refusals = error instanceof SpaceRefusedError ? error.refusals : undefined;
  const message = error instanceof Error ? error.message : String(error);
  if (json) {
    console.log(JSON.stringify({ ok: false, refusals: refusals ?? [{ place: '', ...refusalOf(error) }] }));
  } else {
    console.error(message);
    const hint = project && fixableHint(project);
    if (hint) {
      console.error(hint);
    }
  }

  process.exitCode = 1;
  // Nothing to hand over: the server keeps serving the last space that authored.
  if (ipc) {
    process.disconnect?.();
  }
}
`;

/** The sample a project with no server shows, from the data file it serves: said on the card to be a sample. */
const SAMPLE = { value: 12480, series: [8, 12, 9, 17, 14, 21, 19, 26] };

/** The server action that counts the page's views, in the file it is written to. */
const VIEWS_ACTION = 'page-views';
const VIEWS_FILE = `${ACTIONS_DIR}/views.ts`;

/** The files of the welcome space's numbers — the action that counts them, the sample — which a space's own replace. */
export const EXAMPLE_DATA_FILES: readonly string[] = [VIEWS_FILE, 'public/data/stats.json'];

/**
 * The action a project with a server counts its page's views with: run by the server as it renders the page, once a
 * render, in the project's own `kv` — a number that is the project's from its first page, rather than one made up.
 */
const viewsAction = (): string => `import { defineAction } from '@plitzi/sdk-authoring';

/**
 * Counts the server renders of the home page and answers the total: what the card on it shows.
 *
 * A \`render\` trigger is what a provider of the page may name (\`apiContainer({ runtime: 'server', action })\`), run as
 * the server renders it. The count is kept in the project's \`kv\` (\`${KV_FILE}\` while developing): a reload is one
 * more. \`cacheSeconds\` on the trigger would let a burst of visitors share one answer — and one increment.
 */
export const pageViews = defineAction({
  id: '${VIEWS_ACTION}',
  name: 'Page views',
  description: 'Counts the server renders of the home page and answers the running total.',
  trigger: { type: 'render', access: 'public' },
  steps: [{ id: 'count', task: 'kv.increment', params: { key: 'home:views', amount: '1' } }],
  output: { views: '{{ count.value }}' }
});
`;

/**
 * The plugin the copy hosts, and what it is authored with.
 *
 * Asked for here rather than defaulted on in the package: the platform authors a new space from the same
 * declaration and hosts nobody's plugins, so the slot exists only where a project carries the component to fill
 * it. Its attributes are the component's props, by name. Its numbers are never written into the page: a project with
 * a server counts them (\`${VIEWS_FILE}\`); one with no server shows a sample from a data file it serves, and says so.
 */
const STAT_CARD = {
  type: 'statCard',
  id: 'stat-card',
  declaration: { from: path.posix.relative(SPACE_DIR, `${PLUGINS_DIR}/StatCard/declaration.ts`) }
};

const pluginHost = ({ mode }: CreateAnswers): PluginHostOptions =>
  mode === 'client'
    ? {
        ...STAT_CARD,
        attributes: { label: 'Sample — public/data/stats.json', unit: 'reqs' },
        data: {
          id: 'stats',
          query: '/data/stats.json',
          bind: { value: 'stats.data.value', series: 'stats.data.series' }
        }
      }
    : {
        ...STAT_CARD,
        attributes: { label: 'Page views', unit: 'views' },
        data: { id: 'views', action: VIEWS_ACTION, bind: { value: 'views.views' } }
      };

export const spaceFiles = (answers: CreateAnswers): ProjectFiles => {
  if (answers.source === 'cloud') {
    return {};
  }

  if (answers.template === 'catalog') {
    return {
      ...catalogTemplateFiles({ name: answers.name, shareImage: SHARE_IMAGE, mode: answers.mode }),
      [AUTHOR_FILE]: authorScript()
    };
  }

  if (answers.template === 'blank') {
    return {
      ...emptyTemplateFiles({ name: answers.name, shareImage: SHARE_IMAGE, dir: SPACE_DIR }),
      [AUTHOR_FILE]: authorScript(),
      // A project with no server keeps its data where the browser fetches it; a server's is `src/data/` (`serverFiles`).
      ...(answers.mode === 'client' ? { 'public/data/.gitkeep': '' } : {})
    };
  }

  return {
    ...blankTemplateFiles({
      name: answers.name,
      shareImage: SHARE_IMAGE,
      dir: SPACE_DIR,
      plugin: pluginHost(answers)
    }),
    [AUTHOR_FILE]: authorScript(),
    // As the project's own formatter writes it — a short list on one line — so its first `format` changes nothing.
    ...(answers.mode === 'client'
      ? {
          'public/data/stats.json': `{\n  "value": ${String(SAMPLE.value)},\n  "series": ${JSON.stringify(SAMPLE.series).replaceAll(',', ', ')}\n}\n`
        }
      : { [VIEWS_FILE]: viewsAction() })
  };
};
