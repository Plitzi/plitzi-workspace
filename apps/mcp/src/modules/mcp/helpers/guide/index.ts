import { logicGuide } from './logic';
import { practiceGuide } from './practice';
import { referenceGuide } from './reference';
import { serverGuide } from './server';
import { structureGuide } from './structure';
import { stylingGuide } from './styling';
import { cutTopics } from './topics';

export { guideQuickstart, serverInstructions, widgetsOnlyInstructions } from './instructions';

/** The full reference: its sections in order, each a module. Too long to hand over whole — read by topic, below. */
export const guideText = [referenceGuide, stylingGuide, logicGuide, serverGuide, structureGuide, practiceGuide].join(
  ''
);

/** Each section by a name of its own: how its heading starts, and what sends an agent to it. */
const GUIDE_TOPICS = {
  updated: ['When Plitzi is updated', 'a tool, operation or resource named here is not in your lists'],
  resources: ['Resources (read)', 'every `plitzi://…` address, what it answers, and versions to skip re-reads'],
  navigating: ['Navigating', 'finding your way with search instead of reading element by element'],
  tools: ['Tools', 'what each tool that reads, looks and writes does and answers'],
  people: ['Working with people', 'answering a comment, asking a review, a branch, publishing, maintenance'],
  sketches: ['Sketches', 'trying ideas for the space apart from it'],
  suggestions: ['Suggestions', 'what a batch’s `suggestions` ask, and which to take'],
  readers: ['Readers', 'resources, `plitzi_search` or `plitzi_read`: which to use'],
  addressing: ['Addressing', 'naming an element, where it renders (`runtime`), renaming'],
  elements: ['Elements — create', 'creating, moving, deleting elements; flags, anchors, deferral on one'],
  styling: ['Styling', 'writing classes: shorthands, breakpoints, states, global and id styles'],
  variants: ['Style variants', 'a class’s variants and what an element starts as (`initialState`)'],
  tokens: ['Variables', 'design tokens, schema variables, fonts, light and dark'],
  bindings: ['Data bindings', 'showing data: sources and their scope, transformers, `when`'],
  interactions: ['Interactions', 'making something happen: flows, triggers, steps, params'],
  secrets: ['What is public', 'where a key or private data may go'],
  connectors: ['Connectors', 'a CMS or an API: the manifest, credentials, reading and writing through it'],
  actions: ['Server actions', 'a flow the server runs: sign-ups, emails, webhooks, schedules'],
  functions: ['Functions', 'the space’s own server code'],
  data: ['Data', 'JSON files the server providers read'],
  realtime: ['Realtime channels', 'live updates, presence, broadcasting'],
  tenants: ['Tenants', 'one space serving many businesses'],
  flags: ['Feature flags', 'switching a part on, A/B tests, time windows'],
  layouts: ['Shared layouts', 'a header, sidebar or footer several pages share'],
  components: ['Components', 'a block written once and placed many times'],
  pages: ['Pages & folders', 'pages, slugs, route params, access, 404 and maintenance pages, links'],
  settings: ['Settings', 'space-wide settings: customCss, state, sign-in, SEO'],
  motion: ['Motion', 'animating without stutter'],
  files: ['Files a page loads', 'scripts, images and files of a page'],
  accessibility: ['Accessibility', 'names, labels, headings: a page usable without sight'],
  semantics: ['Semantics', 'the tag each part should be'],
  tests: ["The space's own tests", 'the space’s checks and journeys (`plitzi_test`)']
} as const satisfies Record<string, readonly [heading: string, when: string]>;

export type GuideTopic = keyof typeof GUIDE_TOPICS;

// `Object.fromEntries` and `Object.entries` widen the keys; they are the table's own.
const headings = Object.fromEntries(
  Object.entries(GUIDE_TOPICS).map(([topic, [heading]]) => [topic, heading])
) as Record<GuideTopic, string>;
const cut = cutTopics('guide', guideText, headings);

/** What sends an agent to each topic, in a line: in the guide's contents, and in the skill that carries it (`skills/`). */
export const guideTopicWhen = Object.fromEntries(
  Object.entries(GUIDE_TOPICS).map(([topic, [, when]]) => [topic, when])
) as Record<GuideTopic, string>;

/** The guide's sections, each readable alone: `plitzi://guide/<topic>`. */
export const guideTopics = cut.topics;

export const isGuideTopic = (topic: string): topic is GuideTopic => Object.hasOwn(guideTopics, topic);

/**
 * `plitzi://guide`: how a space is edited, and where each part is explained. The whole was 118 KB in one read — twice
 * the primer, for an agent that needed one section of it.
 */
export const guideContents = [
  cut.intro,
  [
    '## Topics',
    'Read the ones your task needs, several at once with `plitzi_read`:',
    '',
    ...Object.entries(guideTopicWhen).map(([topic, when]) => `- \`plitzi://guide/${topic}\` — ${when}`)
  ].join('\n')
].join('\n\n');
