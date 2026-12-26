import { Option } from 'commander';

import { REVIEW_STATUSES } from '@plitzi/sdk-shared/reviews';

import { API_OPTION, DRY_RUN_OPTION } from './options';
import { positiveInteger } from '../../options';
import { activity } from '../space/activity';
import { comment, comments } from '../space/comments';
import { decision, decisions } from '../space/decisions';
import { deploy, deploys, download, targets } from '../space/deploys';
import { MAINTENANCE_ENVIRONMENTS, maintenance } from '../space/maintenance';
import { pull, PULL_PARTS, pullParts } from '../space/pull';
import { push, PUSH_PARTS } from '../space/push';
import { PUBLISHED_ENVIRONMENTS, publish, releases, rollback, snapshot } from '../space/releases';
import { deliveryNotes, review, reviews } from '../space/reviews';
import { sketch, sketchDelete, sketches } from '../space/sketches';

import type { ActivityOptions } from '../space/activity';
import type { CommentOptions, CommentsOptions } from '../space/comments';
import type { DecisionOptions, DecisionsOptions } from '../space/decisions';
import type { DeployOptions, DownloadOptions } from '../space/deploys';
import type { MaintenanceOptions } from '../space/maintenance';
import type { PullOptions } from '../space/pull';
import type { PushOptions } from '../space/push';
import type { PublishOptions, ReleaseOptions, RollbackOptions, SnapshotOptions } from '../space/releases';
import type { DeliveryNotesOptions, ReviewOptions, ReviewsOptions } from '../space/reviews';
import type { SketchDeleteOptions, SketchOptions, SketchesOptions } from '../space/sketches';
import type { Command } from 'commander';

/** The way on when the space's tests stop a version: the person's own words, kept in the space's activity. */
const DESPITE_TESTS_OPTION = [
  '--despite-tests <why>',
  'Go on with the space’s tests failing, or not played, saying why: kept in the space’s activity'
] as const;

/**
 * `plitzi space pull | push` — the project and its space kept in step — `plitzi space snapshot | publish | rollback |
 * releases` and `plitzi space activity`: what goes live on the space's domains, and what happened on it.
 */
export const registerSpace = (space: Command): void => {
  space
    .command('pull')
    .argument(
      '[parts...]',
      `Only these: ${PULL_PARTS.join(', ')} — into any project connected to the space. None named: the whole space`
    )
    .description(
      'Bring a project made with create --from up to date with its space: what changed there is written, what changed here is kept'
    )
    .option(
      '-f, --force',
      'Where a file changed both here and on the space, take the space’s copy — with functions, overwrite what is not pushed'
    )
    .option(
      '-e, --environment <environment>',
      'Follow another version from now on: main (the draft), or a published environment'
    )
    .option('--branch <name>', 'Follow a branch of the draft from now on, by name: space push then sends it its design')
    .option('--revision <n>', 'Pin a published revision of it, or latest to follow its newest again')
    .option(...API_OPTION)
    .option(...DRY_RUN_OPTION)
    .action((parts: string[], options: PullOptions) =>
      parts.length === 0 ? pull(options) : pullParts(parts, options)
    );

  space
    .command('push')
    .argument(
      '[parts...]',
      `Only these: ${PUSH_PARTS.join(', ')}. None named: what changed — ticked at a terminal, to choose from`
    )
    .description(
      'Put the project back on the space it works with, as its draft: the way back of pull. Refused when the draft changed since'
    )
    .option('-f, --force', 'Replace the space’s draft even when it changed since, or holds work this project never had')
    .option('--cdn <identifier>', 'Which of the space’s CDNs a plugin goes to, when it has several')
    .option('--bucket <identifier>', 'Which bucket a plugin goes in, when there are several')
    .option(...API_OPTION)
    .option(...DRY_RUN_OPTION)
    .action((parts: string[], options: PushOptions) => push(parts, options));

  space
    .command('snapshot')
    .description(
      'Keep the draft as the next revision of an environment — nothing a visitor sees changes until it is published'
    )
    .addOption(
      new Option('-e, --environment <environment>', 'Where it goes')
        .choices([...PUBLISHED_ENVIRONMENTS])
        .default('production')
    )
    .option('-m, --message <words>', 'What it is for: the words the list of revisions shows')
    .option(...DESPITE_TESTS_OPTION)
    .option('--json', 'The snapshot as one object')
    .option(...API_OPTION)
    .action((options: SnapshotOptions) => snapshot(options));

  space
    .command('publish')
    .argument('<domain>', 'One of the space’s domains: example.com')
    .description(
      'Point a domain at a revision, recorded as a release: named (-r), it stays on it; left out, it follows the environment’s latest'
    )
    .addOption(
      new Option('-e, --environment <environment>', 'The revision’s environment')
        .choices(['main', ...PUBLISHED_ENVIRONMENTS])
        .default('production')
    )
    .addOption(
      new Option(
        '-r, --revision <n>',
        'The revision it stays on; left out, it follows the environment’s latest'
      ).argParser(positiveInteger)
    )
    .option('--deploy', 'On a domain whose site a provider holds, deploy it when the revision needs one')
    .option(
      '--at <moment>',
      'Publish later instead, at an ISO 8601 moment (2026-12-01T09:00Z): a plan with deploy automation'
    )
    .option(...DESPITE_TESTS_OPTION)
    .option('--json', 'The release as one object')
    .option(...API_OPTION)
    .action((domain: string, options: PublishOptions) => publish(domain, options));

  space
    .command('rollback')
    .argument('<domain>', 'One of the space’s domains: example.com')
    .description('Put back on a domain what it served right before its latest release — or the version named with --to')
    .option('--to <version>', 'A version from its history, as environment@revision: production@9')
    .option('--json', 'The release as one object')
    .option(...API_OPTION)
    .action((domain: string, options: RollbackOptions) => rollback(domain, options));

  space
    .command('releases')
    .argument('[domain]', 'One domain’s history, newest first; every domain with what it serves when left out')
    .description('What each domain serves and what a rollback would put back — or one domain’s releases')
    .option('--json', 'The answer as one object')
    .option(...API_OPTION)
    .action((domain: string | undefined, options: ReleaseOptions) => releases(domain, options));

  space
    .command('maintenance')
    .argument('[action]', 'on, or off; left out, where each environment stands')
    .description(
      'Put an environment under maintenance — its visitors see its maintenance page, nothing of it runs — or open it again'
    )
    .addOption(
      new Option('-e, --environment <environment>', 'The environment')
        .choices([...MAINTENANCE_ENVIRONMENTS])
        .default('production')
    )
    .option('-m, --message <words>', 'on: what visitors and refused calls are told')
    .option('--until <moment>', 'on: when it is expected to end, an ISO 8601 moment — told as Retry-After')
    .option('--json', 'The answer as one object')
    .option(...API_OPTION)
    .action((action: string | undefined, options: MaintenanceOptions) => maintenance(action, options));

  space
    .command('targets')
    .description(
      'Every domain: where its site is (Plitzi, or a copy on GitHub Pages, AWS, Cloudflare…), what it serves, what it asks'
    )
    .option('--json', 'The targets, the providers and the plan’s limits as one object')
    .option(...API_OPTION)
    .action((options: DeployOptions) => targets(options));

  space
    .command('deploy')
    .argument('<domain>', 'A domain whose site a provider holds')
    .description('Build and ship again what the domain serves — --redeploy to bring it to the newest versions')
    .option('--redeploy', 'Say it is to update the versions the site runs')
    .option('-f, --follow', 'Stay, say its log as it runs, and end with how it ended (exit 1 when it failed)')
    .option('--json', 'The deploy as one object')
    .option(...API_OPTION)
    .action((domain: string, options: DeployOptions) => deploy(domain, options));

  space
    .command('deploys')
    .argument('[domain]', 'One domain’s deploys; every domain’s when left out')
    .description('The latest deploys, newest first: what each shipped and how it ended')
    .option('--json', 'The deploys as one object')
    .option(...API_OPTION)
    .action((domain: string | undefined, options: DeployOptions) => deploys(domain, options));

  space
    .command('download')
    .argument('<deploy>', 'The deploy, by its number (plitzi space deploys lists them)', positiveInteger)
    .description('Save a kept deploy’s site as a zip, to host it anywhere by hand')
    .option('-o, --out <file>', 'Where to save it; deploy-<n>.zip here when left out')
    .option(...API_OPTION)
    .action((deployId: number, options: DownloadOptions) => download(deployId, options));

  space
    .command('activity')
    .description(
      'What happened on the space: the draft changed (a person in the builder, an agent, the autofix), a version went out, an action failed — your own pushes left out'
    )
    .option('-f, --follow', 'Stay, and say each as it happens: what an agent runs in the background to hear of them')
    .option('--after <cursor>', 'From where a previous read left off — the cursor it gave — not from the latest')
    .option('--mine', 'Keep your own pushes too')
    .option('--branch <name>', 'An open branch, by name: its changes and threads instead of the draft’s')
    .addOption(new Option('--limit <n>', 'At most this many a page').argParser(positiveInteger))
    .option('--json', 'One page as one object — with --follow, one a line as it arrives — for a tool or an agent')
    .option(...API_OPTION)
    .action((options: ActivityOptions) => activity(options));

  space
    .command('comments')
    .description('The feedback people left on the space, pinned to its elements: the threads waiting, who said what')
    .option('--all', 'Every thread, the resolved ones too')
    .option('--element <id>', 'Only the threads on this element')
    .option('--mine', 'Only the threads assigned to you, or naming you')
    .option('--json', 'The threads as one object, for a tool or an agent')
    .option(...API_OPTION)
    .action((options: CommentsOptions) => comments(options));

  space
    .command('comment <thread>')
    .description(
      'Answer a comment thread, as you: reply, then take it on, mark it addressed — a person closes it — resolve, reopen or assign it'
    )
    .option('--reply <text>', 'What you say, at the end of the thread')
    .option('--internal', 'With --reply, on a thread shared with the client: a note the team alone reads')
    .option('--claim', 'Take it on: in progress, so nobody else works on the same feedback')
    .option('--addressed', 'Done: for the person who asked to look at and close')
    .option('--resolve', 'Close it — an agent only when the person asked it to')
    .option('--reopen', 'Open it again')
    .option('--assign <name>', 'Give it to someone who reaches the space — a name, or me — who hears of it by mail')
    .option('--unassign', 'Give it to nobody')
    .option('--json', 'The thread as it is left, as one object')
    .option(...API_OPTION)
    .action((thread: string, options: CommentOptions) => comment(thread, options));

  space
    .command('sketches')
    .description("The space's sketches — ideas tried apart from it, made in the builder or through the MCP")
    .option('--json', 'The sketches as one object')
    .option(...API_OPTION)
    .action((options: SketchesOptions) => sketches(options));

  const sketchCommand = space.command('sketch').description('A sketch of the space: read as lines, or deleted');
  sketchCommand
    .command('show <id>', { isDefault: true })
    .description('A sketch in lines — its pages, flows and notes — or one page: a line per layer and object')
    .option('--page <page>', 'Only this page, a line per layer and object, each with its version')
    .option('--json', 'As one object, for a tool or an agent')
    .option(...API_OPTION)
    .action((id: string, options: SketchOptions) => sketch(id, options));
  sketchCommand
    .command('delete <id>')
    .description('Delete a sketch — its pages and pictures — or one page of it, for good')
    .option('--page <page>', 'Only this page')
    .option('--yes', 'Said: it cannot be undone')
    .option(...API_OPTION)
    .action((id: string, options: SketchDeleteOptions) => sketchDelete(id, options));

  space
    .command('reviews')
    .description('The reviews of the space’s versions: where each stands, who said what, what it waits for')
    .addOption(new Option('--status <status>', 'Only these').choices([...REVIEW_STATUSES]))
    .option('--environment <environment>', 'Only this environment’s snapshots')
    .option('--branch <name>', 'Only this branch’s, by name')
    .option('--json', 'The reviews as one object, for a tool or an agent')
    .option(...API_OPTION)
    .action((options: ReviewsOptions) => reviews(options));

  space
    .command('review [environment]')
    .description(
      'Ask a review, as you: of a snapshot (its environment, its latest unless --revision) or a branch as it is now (--branch) — never a verdict: approving is a person’s, in the builder'
    )
    .option('--branch <name>', 'A branch of the draft, by name, as it is now')
    .addOption(new Option('--revision <n>', 'The snapshot to review').argParser(positiveInteger))
    .option('--reviewer <name...>', 'Who to ask: people who may approve the space')
    .option('--note <text>', 'What to look at — or, after changes were asked for, what changed')
    .option('--json', 'The review as one object')
    .option(...API_OPTION)
    .action((environment: string | undefined, options: ReviewOptions) => review(environment, options));

  space
    .command('delivery-notes [environment] [revision]')
    .description(
      'The versions delivered with their notes — or a snapshot’s delivery notes, written for whoever marks it delivered in the builder'
    )
    .option('--write <file>', 'Write the snapshot’s notes from this file, whole')
    .option('--json', 'As one object')
    .option(...API_OPTION)
    .action((environment: string | undefined, revision: string | undefined, options: DeliveryNotesOptions) =>
      deliveryNotes(environment, revision, options)
    );

  space
    .command('decisions')
    .description('The decisions kept with the space: what was decided, why, by whom, and what each is about')
    .option('--json', 'The decisions as one object, for a tool or an agent')
    .option(...API_OPTION)
    .action((options: DecisionsOptions) => decisions(options));

  space
    .command('decision <title>')
    .description(
      'Keep a decision, as you: what was decided (the title) and why — or change one by its --id. Removing one is a person’s, in the builder'
    )
    .option('--why <text>', 'Why it was decided, and what it rules out')
    .option('--why-file <file>', 'The why from this file, whole')
    .option('--id <id>', 'The decision to change, whole (plitzi space decisions lists them)')
    .option('--page <pageId>', 'The page it is about')
    .option('--element <elementId>', 'The element it is about')
    .option('--json', 'The decision as one object')
    .option(...API_OPTION)
    .action((title: string, options: DecisionOptions) => decision(title, options));
};
