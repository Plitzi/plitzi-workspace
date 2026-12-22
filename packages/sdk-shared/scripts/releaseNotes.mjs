// What a version changed, as its GitHub release says it: read off the CLI's CHANGELOG, whose changeset carries the notes
// of every package (`.changeset/README.md`), without what only a package's own changelog needs — the commit hashes, the
// "Patch Changes" heading, the dependencies bumped. plitzi.com's "What's new" page reads the releases.
//
//   node packages/sdk-shared/scripts/releaseNotes.mjs v0.40.15

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CHANGELOG = new URL('../../../apps/cli/CHANGELOG.md', import.meta.url);

const VERSION_HEADING = /^## \d/;
/** An entry as changesets writes it: a list item that opens with its commit, its body indented by two. */
const ENTRY = /^- [0-9a-f]{7,40}: ?/;
const DEPENDENCIES = /^- Updated dependencies/;

/** The lines under a version's heading, up to the next version's. */
const sectionOf = (changelog, version) => {
  const lines = changelog.split('\n');
  const start = lines.indexOf(`## ${version}`);
  if (start === -1) {
    return undefined;
  }

  const rest = lines.slice(start + 1);
  const end = rest.findIndex(line => VERSION_HEADING.test(line));

  return end === -1 ? rest : rest.slice(0, end);
};

/** The notes of a version, or undefined when the changelog has none written for it. */
export const releaseNotes = (changelog, version) => {
  const section = sectionOf(changelog, version);
  if (!section) {
    return undefined;
  }

  const kept = [];
  let inEntry = false;
  for (const line of section) {
    if (ENTRY.test(line)) {
      inEntry = true;
      kept.push('', line.replace(ENTRY, ''));
    } else if (DEPENDENCIES.test(line) || line.startsWith('### ')) {
      inEntry = false;
    } else if (inEntry) {
      kept.push(line.replace(/^ {2}/, ''));
    }
  }

  const notes = kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return notes === '' ? undefined : notes;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = (process.argv[2] ?? '').replace(/^v/, '');
  const notes = releaseNotes(readFileSync(CHANGELOG, 'utf8'), version);
  if (notes === undefined) {
    console.error(`apps/cli/CHANGELOG.md has no notes for "${version}": name a version it lists, e.g. v0.40.15.`);
    process.exit(1);
  }

  console.log(notes);
}
