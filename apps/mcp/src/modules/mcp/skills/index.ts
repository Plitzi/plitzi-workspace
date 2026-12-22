import { SkillsExtension, memorySkillFiles } from '@modelcontextprotocol/server/ext/skills';

import { servedSkills, skillsOf } from '@plitzi/sdk-shared/instructions';

import { guideTopicWhen, guideTopics } from '../helpers/guide';
import { renderGuideAsSkill } from '../resources/renderGuide';

import type { GuideTopic } from '../helpers/guide';
import type { SkillCatalog } from '@modelcontextprotocol/server/ext/skills';
import type { InstructionsDraft } from '@plitzi/sdk-shared/instructions';

/** What a skill is made of: when a client loads it, what it says first, and the guide's topics it carries as files. */
interface SkillSpec {
  description: string;
  body: string;
  topics: readonly GuideTopic[];
}

const START =
  'Read `plitzi://primer/main` first, once, with `plitzi_read`: what the space has, and how a change is written, tried ' +
  '(`dryRun`) and saved. Then read the files below that the task needs, before writing what they cover.';

/**
 * The guide as skills (the MCP Skills extension): each task's part of it, which a client offers its model by name and
 * loads when the task comes up. The same text as `plitzi://guide/<topic>`, which stays: a client without skills — most
 * of them, `claude -p` and the Agent SDK among them — reads that. Every topic is in one skill, and only one.
 */
export const SPACE_SKILLS = {
  'edit-space': {
    description:
      'Build or change the pages of a Plitzi space: elements, pages and routes, layouts, components, settings, feature ' +
      'flags, accessibility and the space’s own tests. Use it for any change to a Plitzi site or app through its MCP ' +
      'server.',
    body:
      `${START} Find elements with \`plitzi_search\`, change them with \`plitzi_apply\`, look with \`plitzi_look\`, ` +
      'and finish with `plitzi://issues/main`: none of its `errors` may be yours.',
    topics: [
      'tools',
      'readers',
      'navigating',
      'resources',
      'addressing',
      'elements',
      'pages',
      'layouts',
      'components',
      'settings',
      'flags',
      'tenants',
      'accessibility',
      'semantics',
      'suggestions',
      'tests',
      'updated'
    ]
  },
  'style-space': {
    description:
      'Style a Plitzi space: classes, breakpoints, states and variants, design tokens, light and dark, fonts, motion. ' +
      'Use it to design, restyle, theme or animate a Plitzi site or app.',
    body: `${START} A style is a class (a definition) and the element that wears it, written in one batch.`,
    topics: ['styling', 'variants', 'tokens', 'motion', 'files']
  },
  'connect-data': {
    description:
      'Show real data in a Plitzi space: bindings, transformers, a CMS or API through a connector (Strapi, WordPress, ' +
      'Contentful, any REST service), data files and live updates.',
    body:
      `${START} Everything the space holds is public: a key goes in a credential its owner attaches, never in what you ` +
      'write.',
    topics: ['bindings', 'connectors', 'data', 'realtime', 'secrets']
  },
  'automate-space': {
    description:
      'Make a Plitzi space do something: interaction flows (a click, a form, a shortcut), server actions (emails, ' +
      'sign-ups, webhooks, schedules) and the space’s own server code.',
    body: `${START} What a step takes is \`plitzi://explain/<step>\`; read it before you use one you do not know.`,
    topics: ['interactions', 'actions', 'functions']
  },
  'work-with-people': {
    description:
      'Work on a Plitzi space with the people who own it: answer their comments, ask for a review, use a branch, publish ' +
      'or roll back a version, set maintenance, sketch ideas apart from the space.',
    body: `${START} Publishing, rolling back and maintenance reach visitors: only when the person asked for it.`,
    topics: ['people', 'sketches']
  }
} as const satisfies Record<string, SkillSpec>;

const WIDGET_SKILL = 'render-widget';
const WIDGET_DESCRIPTION =
  'Show the user a widget drawn in the conversation — a card, a chart, a table, a form, a small app — with ' +
  'plitzi_render. Use it when an answer is clearer seen than read. It never touches a space.';

// One line each, quoted: a colon or an ampersand in a description would make another YAML of it.
const skillFile = (name: string, description: string, body: string): string =>
  `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\n---\n\n${body.trim()}\n`;

const spaceSkillFiles = (): Record<string, string> =>
  Object.fromEntries(
    Object.entries<SkillSpec>(SPACE_SKILLS).flatMap(([name, { description, body, topics }]): [string, string][] => [
      [
        `${name}/SKILL.md`,
        skillFile(
          name,
          description,
          [
            body,
            topics
              .map(topic => `- [references/${topic}.md](references/${topic}.md) — ${guideTopicWhen[topic]}`)
              .join('\n')
          ].join('\n\n')
        )
      ],
      ...topics.map((topic): [string, string] => [`${name}/references/${topic}.md`, `${guideTopics[topic]}\n`])
    ])
  );

const widgetSkillFiles = (): Record<string, string> => ({
  [`${WIDGET_SKILL}/SKILL.md`]: skillFile(WIDGET_SKILL, WIDGET_DESCRIPTION, renderGuideAsSkill.body),
  ...Object.fromEntries(
    Object.entries(renderGuideAsSkill.files).map(([file, text]) => [`${WIDGET_SKILL}/${file}`, text])
  )
});

// Made once a process, on the first connection that asks: the text is the release's, and digesting it is the cost.
let forASpace: Promise<SkillCatalog> | undefined;
let withoutOne: Promise<SkillCatalog> | undefined;

/** How many spaces' own skills a process keeps made: past it, the one asked for longest ago is made again. */
const SPACES_KEPT = 32;
const forTheirSkills = new Map<string, Promise<SkillCatalog>>();

/**
 * Plitzi's skills and the space's own beside them, each of those under a name that says so (`space-<name>`). Kept by the
 * version of what the space says: digesting every file is the cost, and an agent asks for them one by one. Never strict:
 * a skill of theirs a client would refuse is left out — saving one checks that — and takes none of the others with it.
 */
const withSpaceSkills = ({ files, version }: InstructionsDraft): Promise<SkillCatalog> => {
  const made =
    forTheirSkills.get(version) ??
    SkillsExtension.load(memorySkillFiles({ ...spaceSkillFiles(), ...widgetSkillFiles(), ...servedSkills(files) }));
  forTheirSkills.delete(version);
  forTheirSkills.set(version, made);
  const [oldest] = forTheirSkills.keys();
  if (forTheirSkills.size > SPACES_KEPT) {
    forTheirSkills.delete(oldest);
  }

  return made;
};

/** The skills of a connection: the guide's and the space's `own` when it has one, and the widget's, which needs none. */
export const skillsFor = (hasSpace: boolean, own?: InstructionsDraft): Promise<SkillCatalog> => {
  if (hasSpace && own && skillsOf(own.files).length > 0) {
    return withSpaceSkills(own);
  }

  if (hasSpace) {
    return (forASpace ??= SkillsExtension.load(memorySkillFiles({ ...spaceSkillFiles(), ...widgetSkillFiles() }), {
      strict: true
    }));
  }

  return (withoutOne ??= SkillsExtension.load(memorySkillFiles(widgetSkillFiles()), { strict: true }));
};
