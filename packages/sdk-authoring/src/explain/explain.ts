import { interactionBasicTriggers } from '@plitzi/sdk-elements/elements/declarations';
import { BUILTIN_ELEMENT_CALLBACKS } from '@plitzi/sdk-shared/authoring';
import { GLOBAL_SOURCES } from '@plitzi/sdk-shared/dataSource';
import { FILTER_DOCS, FUNCTION_DOCS } from '@plitzi/sdk-shared/helpers/twigWrapper/filters/catalog';
import { STYLE_STATE_LABELS, STYLE_STATE_MEANINGS } from '@plitzi/sdk-shared/style';

import {
  elementAncestorTypes,
  elementAttributeNames,
  elementAttributeValues,
  elementCallbacks,
  elementCatalog,
  elementDefaultAttributes,
  elementLeafTypes,
  elementSlots,
  elementDefaultStyles,
  elementMarks,
  elementPublishes,
  elementSourceTypes,
  elementTriggers,
  typeCallbackDefinitions,
  typeTriggerDefinitions
} from '../elements';
import * as elementSteps from '../elements/steps';
import { BUILTIN_GLOBAL_CALLBACKS, BUILTIN_UTILITIES } from '../interactions';
import * as interactionSteps from '../interactions/steps';
import { authoringCodeEntry, AUTHORING_CODES } from '../schema/codes';
import { PAGE_SPEC_KEYS } from '../schema/guard';
import { BUILTIN_TRANSFORMERS } from '../transformers';
import { BUILDER_SIGNATURES, builderCall } from './builders';
import { AUTHORING_HELPERS, MOTION_ENTRY } from './helpers';
import { SOURCE_DOCS, sourceFields } from './sources';
import { STYLE_STATES } from '../style/css';

import type { AuthoringCodeEntry } from '../schema/codes';
import type { InteractionCallback, InteractionCallbackParam } from '@plitzi/sdk-shared';
import type { ParamSpec } from '@plitzi/sdk-shared/authoring';

/**
 * What a name means in the authoring surface — an element type, a step, a trigger, a problem's code, a transformer —
 * answered from the catalogues the checks themselves read, so it cannot say anything they do not.
 *
 * The question an agent otherwise answers by searching eight thousand lines of `.d.ts`: what does `navigate` take,
 * what does `onPageLoad` hand its flow, what attributes has a `container`. `plitzi explain` prints it, and the MCP
 * serves it, from here.
 */

export interface ParamInfo {
  name: string;
  type: string;
  description?: string;
  default?: unknown;
  options?: readonly string[];
  required?: boolean;
}

export type Explanation =
  | {
      kind: 'element';
      name: string;
      label: string;
      description: string;
      factory: string;
      attributes: { name: string; default?: unknown; values?: readonly string[] }[];
      triggers: string[];
      callbacks: string[];
      slots: string[];
      /** The type it has to be inside, for one that only works in another. */
      inside?: string;
      /** The name its data source is published under: `<source>_<id>`. */
      source?: string;
      /** What that source holds, field by field, as the element declares it. */
      publishes?: Record<string, string>;
      /** What it writes on its node that a style or a check reads (`marks`). */
      marks?: Record<string, string>;
      /** What it is drawn with before any class: its own rules, and each `subType`'s instead. */
      drawn?: { own: Record<string, string | number>; subTypes: Record<string, Record<string, string | number>> };
      holdsChildren: boolean;
    }
  | {
      kind: 'step';
      name: string;
      title: string;
      /** How the runtime finds it: a global callback by its module, an element callback on an element, a utility alone. */
      type: 'globalCallback' | 'callback' | 'utility';
      /** The authoring function that writes it, when there is one. */
      builder?: string;
      /** The element types that answer to it, for an element callback. */
      answeredBy?: string[];
      params: ParamInfo[];
      /** What a later step reads of it, named: `{{ <step>.field }}` — and the only fields a `when` can ask it about. */
      reads: string[];
    }
  | {
      kind: 'trigger';
      name: string;
      title: string;
      builder?: string;
      /** What a flow it starts reads: `{{ <step>.field }}`. */
      reads: string[];
      /** The types that fire it — every element, or the ones named. */
      firedBy: string[] | 'every element';
      params: ParamInfo[];
    }
  | { kind: 'code'; name: string; codeKind: AuthoringCodeEntry['kind']; means: string; fix: string }
  | { kind: 'transformer'; name: string; title: string; description: string; params: ParamInfo[] }
  | { kind: 'helper'; name: string; signature: string; summary: string; example: string }
  | { kind: 'filter'; name: string; signature: string; summary: string; example: string }
  | { kind: 'function'; name: string; signature: string; summary: string; example: string }
  | { kind: 'source'; name: string; summary: string; example: string; fields: string[] }
  | { kind: 'state'; name: string; label: string; meaning: string }
  /** A field a page is written with: where its meaning is — its type's, never said again here. */
  | { kind: 'pageField'; name: string; see?: string };

export type ExplainKind = Explanation['kind'];

/** What each kind is called when listed. */
export const EXPLAIN_KINDS: Record<ExplainKind, string> = {
  element: 'elements',
  step: 'steps',
  trigger: 'triggers',
  code: 'codes',
  transformer: 'transformers',
  helper: 'helpers',
  filter: 'filters',
  function: 'functions',
  source: 'sources',
  state: 'states',
  pageField: 'pageFields'
};

/** A global source by its name, as the type of the globals knows them. */
const globalSource = (name: string): (typeof GLOBAL_SOURCES)[number] | undefined =>
  GLOBAL_SOURCES.find(source => source === name);

const isExplainKind = (kind: string): kind is ExplainKind => Object.hasOwn(EXPLAIN_KINDS, kind);

/** A kind by what it is called when listed (`steps`) or by itself (`step`). */
export const explainKindOf = (name: string): ExplainKind | undefined =>
  Object.keys(EXPLAIN_KINDS)
    .filter(isExplainKind)
    .find(kind => kind === name || EXPLAIN_KINDS[kind] === name);

const fromSpec = (spec: ParamSpec): ParamInfo[] =>
  Object.entries(spec).map(([name, param]) => ({
    name,
    type: param.type,
    description: param.description,
    ...(param.default === undefined ? {} : { default: param.default }),
    // The values it takes only when it is a choice: a `json` param's options are a hint for one of the builder's
    // controls (a boolean picked from true/false), and said as its only values they would read as all it takes.
    ...(param.options && param.type === 'select' ? { options: param.options } : {}),
    ...(param.required ? { required: true } : {})
  }));

const optionsOf = (param: InteractionCallbackParam): readonly string[] | undefined => {
  if (!('options' in param) || !Array.isArray(param.options)) {
    return undefined;
  }

  return param.options.flatMap((option: unknown) => {
    if (typeof option === 'string') {
      return [option];
    }

    return typeof option === 'object' && option !== null && 'value' in option ? [String(option.value)] : [];
  });
};

const fromCallback = (callback: InteractionCallback): ParamInfo[] =>
  // Params that depend on what the node already holds are a function: there is no fixed list to say.
  Object.entries<InteractionCallbackParam>(typeof callback.params === 'function' ? {} : callback.params).map(
    ([name, param]) => {
      const options = optionsOf(param);

      return {
        name,
        // A control chosen by what the node holds has no one type: it is the one the editor shows.
        type: typeof param.type === 'function' ? 'depends on the other params' : param.type,
        ...(param.label ? { description: param.label } : {}),
        ...('defaultValue' in param && param.defaultValue !== undefined ? { default: param.defaultValue } : {}),
        ...(options ? { options } : {})
      };
    }
  );

/** The functions authoring writes steps with, by their exported name. */
const builders = new Set(
  Object.entries({ ...interactionSteps, ...elementSteps })
    .filter(([, value]) => typeof value === 'function')
    .map(([name]) => name)
);

/**
 * The builder of an action whose builder is not named after it. Checked by a test against the exports, so a renamed
 * builder breaks the build rather than this answer.
 */
export const BUILDER_NAMES: Record<string, string> = {
  setState: 'updateElement',
  toggleState: 'toggleElement',
  performQuery: 'reloadApi',
  cancelQuery: 'cancelApi',
  delayTime: 'delay',
  // A carousel's own steps, written with its name: `explain carouselNext` answered nothing.
  next: 'carouselNext',
  previous: 'carouselPrevious',
  goTo: 'carouselGoTo',
  play: 'carouselPlay',
  pause: 'carouselPause'
};

/**
 * The builder of a global callback not named after its action. Apart from {@link BUILDER_NAMES} because that table is
 * the element callbacks': `setState` the global callback is written `setState(…)`, the element one `updateElement(…)`.
 * The auth builders keep a prefix the actions do not have — a bare `login` would be too vague at an import.
 */
export const GLOBAL_CALLBACK_BUILDERS: Record<string, string> = {
  login: 'authLogin',
  logout: 'authLogout',
  logoutEverywhere: 'authLogoutEverywhere',
  refreshDetails: 'authRefreshDetails'
};

/** The step a builder writes when the builder is not named after it: `reloadApi` is how `performQuery` is written. */
const stepOfBuilder = (name: string): string | undefined =>
  Object.entries({ ...BUILDER_NAMES, ...GLOBAL_CALLBACK_BUILDERS }).find(([, builder]) => builder === name)?.[0];

const builderOf = (action: string, type: string): string | undefined => {
  const named =
    type === 'globalCallback' ? (GLOBAL_CALLBACK_BUILDERS[action] ?? action) : (BUILDER_NAMES[action] ?? action);

  return builders.has(named) ? named : undefined;
};

const definitionIn = (catalog: Record<string, InteractionCallback>, name: string): InteractionCallback | undefined =>
  Object.hasOwn(catalog, name) ? catalog[name] : undefined;

const triggerDefinition = (name: string): InteractionCallback | undefined =>
  definitionIn(interactionBasicTriggers, name) ?? definitionIn(typeTriggerDefinitions, name);

/** The attributes each type is authored with; `null` for one that takes any, which is said by its defaults. */
const attributeNames: Record<string, readonly string[] | null> = elementAttributeNames;

const explainElement = (type: string): Explanation | undefined => {
  if (!Object.hasOwn(elementCatalog, type)) {
    return undefined;
  }

  const defaults = elementDefaultAttributes[type] ?? {};
  const values = elementAttributeValues[type] ?? {};
  const names = attributeNames[type] ?? Object.keys(defaults);

  return {
    kind: 'element',
    name: type,
    label: elementCatalog[type].label,
    description: elementCatalog[type].description,
    factory: `${type}({ … })`,
    attributes: names.map(name => ({
      name,
      ...(Object.hasOwn(defaults, name) ? { default: defaults[name] } : {}),
      ...(Object.hasOwn(values, name) ? { values: values[name] } : {})
    })),
    triggers: elementTriggers[type] ?? [],
    callbacks: elementCallbacks[type] ?? [],
    slots: elementSlots[type] ?? [],
    ...(Object.hasOwn(elementAncestorTypes, type) ? { inside: elementAncestorTypes[type] } : {}),
    ...(Object.hasOwn(elementSourceTypes, type) ? { source: elementSourceTypes[type] } : {}),
    ...(Object.hasOwn(elementPublishes, type) ? { publishes: elementPublishes[type] } : {}),
    ...(Object.hasOwn(elementMarks, type) ? { marks: elementMarks[type] } : {}),
    ...(Object.hasOwn(elementDefaultStyles, type) ? { drawn: elementDefaultStyles[type] } : {}),
    holdsChildren: !elementLeafTypes.includes(type)
  };
};

const explainTrigger = (name: string): Explanation | undefined => {
  const definition = triggerDefinition(name);
  if (!definition) {
    return undefined;
  }

  const basic = Object.hasOwn(interactionBasicTriggers, name);

  return {
    kind: 'trigger',
    name,
    title: definition.title,
    ...(builders.has(name) ? { builder: name } : {}),
    reads: Object.keys(definition.preview ?? {}),
    firedBy: basic
      ? 'every element'
      : Object.entries(elementTriggers)
          .filter(([, triggers]) => triggers.includes(name))
          .map(([type]) => type),
    params: fromCallback(definition)
  };
};

const explainSteps = (name: string): Explanation[] => {
  const steps: Explanation[] = [];
  if (Object.hasOwn(BUILTIN_GLOBAL_CALLBACKS, name)) {
    const step = BUILTIN_GLOBAL_CALLBACKS[name];
    const builder = builderOf(name, 'globalCallback');
    steps.push({
      kind: 'step',
      name,
      title: step.title,
      type: 'globalCallback',
      ...(builder ? { builder } : {}),
      params: fromSpec(step.params),
      reads: Object.keys(step.preview ?? {})
    });
  }

  const shared = Object.hasOwn(BUILTIN_ELEMENT_CALLBACKS, name);
  const definition = definitionIn(typeCallbackDefinitions, name);
  if (shared || definition) {
    const builder = builderOf(name, 'callback');
    // A type's own callback is said from its definition; the ones every element answers to, from their declaration.
    const own = shared ? undefined : definition;
    steps.push({
      kind: 'step',
      name,
      title: own ? own.title : BUILTIN_ELEMENT_CALLBACKS[name].title,
      type: 'callback',
      ...(builder ? { builder } : {}),
      answeredBy: Object.entries(elementCallbacks)
        .filter(([, callbacks]) => callbacks.includes(name))
        .map(([type]) => type),
      params: own ? fromCallback(own) : fromSpec(BUILTIN_ELEMENT_CALLBACKS[name].params),
      reads: Object.keys((own ? own.preview : BUILTIN_ELEMENT_CALLBACKS[name].preview) ?? {})
    });
  }

  if (Object.hasOwn(BUILTIN_UTILITIES, name)) {
    const utility = BUILTIN_UTILITIES[name];
    const builder = builderOf(name, 'utility');
    steps.push({
      kind: 'step',
      name,
      title: utility.title,
      type: 'utility',
      ...(builder ? { builder } : {}),
      params: fromSpec(utility.params),
      reads: Object.keys(utility.preview ?? {})
    });
  }

  return steps;
};

/** The helpers `explain` knows, `motion` with them: an element's field said as one. */
const HELPERS: Readonly<Record<string, (typeof AUTHORING_HELPERS)[string]>> = {
  ...AUTHORING_HELPERS,
  motion: MOTION_ENTRY
};

/** Everything a name is — an action can be both a global and an element callback (`setState`), and is said as both. */
export const explain = (name: string): Explanation[] => {
  const code = authoringCodeEntry(name);
  const element = explainElement(name);
  const trigger = explainTrigger(name);
  const transformer = Object.hasOwn(BUILTIN_TRANSFORMERS, name) ? BUILTIN_TRANSFORMERS[name] : undefined;
  const helper = Object.hasOwn(HELPERS, name) ? HELPERS[name] : undefined;
  const filter = Object.hasOwn(FILTER_DOCS, name) ? FILTER_DOCS[name] : undefined;
  const templateFunction = Object.hasOwn(FUNCTION_DOCS, name) ? FUNCTION_DOCS[name] : undefined;
  const source = globalSource(name);
  // A state a class styles, asked by its name: a run's `explain active` failed nine times, where the open tab is
  // `current` and `active` the press.
  const state = STYLE_STATES.find(each => each === name);
  // Asked by the name the code calls it: what `reloadApi(…)` writes is the `performQuery` step.
  const builtStep = stepOfBuilder(name);
  // A page's own field: a run's `explain unauthorizedRedirect` found nothing, the rule it names undocumented to it.
  const pageField = PAGE_SPEC_KEYS.find(key => key === name);

  return [
    ...(code ? [{ kind: 'code' as const, name, codeKind: code.kind, means: code.means, fix: code.fix }] : []),
    ...(element ? [element] : []),
    ...(trigger ? [trigger] : []),
    ...explainSteps(name),
    ...(builtStep ? explainSteps(builtStep) : []),
    ...(transformer
      ? [
          {
            kind: 'transformer' as const,
            name,
            title: transformer.title,
            description: transformer.description,
            params: fromSpec(transformer.params)
          }
        ]
      : []),
    ...(helper ? [{ kind: 'helper' as const, name, ...helper }] : []),
    ...(filter ? [{ kind: 'filter' as const, name, ...filter }] : []),
    ...(templateFunction ? [{ kind: 'function' as const, name, ...templateFunction }] : []),
    ...(source ? [{ kind: 'source' as const, name, ...SOURCE_DOCS[source], fields: sourceFields(source) }] : []),
    ...(state
      ? [{ kind: 'state' as const, name, label: STYLE_STATE_LABELS[state], meaning: STYLE_STATE_MEANINGS[state] }]
      : []),
    ...(pageField
      ? [{ kind: 'pageField' as const, name, ...(PAGE_FIELD_SEE[pageField] ? { see: PAGE_FIELD_SEE[pageField] } : {}) }]
      : [])
  ];
};

/** Where more of a page's field is said than its type says: who may open a page, and where the others go. */
const PAGE_FIELD_SEE: Partial<Record<(typeof PAGE_SPEC_KEYS)[number], string>> = {
  accessLevel: 'who may open the page and where the others go: the plitzi-authoring skill, reference/auth.md',
  access: 'who may open the page and where the others go: the plitzi-authoring skill, reference/auth.md',
  unauthorizedRedirect: 'who may open the page and where the others go: the plitzi-authoring skill, reference/auth.md'
};

/** Every name of one kind, with a line about each — what to ask `explain` about next. */
export const explainList = (kind: ExplainKind): { name: string; summary: string }[] => {
  const sorted = (entries: { name: string; summary: string }[]) => entries.sort((a, b) => a.name.localeCompare(b.name));

  switch (kind) {
    case 'element':
      return sorted(Object.entries(elementCatalog).map(([name, element]) => ({ name, summary: element.label })));
    case 'trigger':
      return sorted(
        [...new Set([...Object.keys(interactionBasicTriggers), ...Object.keys(typeTriggerDefinitions)])].map(name => ({
          name,
          summary: triggerDefinition(name)?.title ?? name
        }))
      );
    case 'step':
      return sorted([
        ...Object.entries(BUILTIN_GLOBAL_CALLBACKS).map(([name, step]) => ({ name, summary: step.title })),
        ...Object.entries({ ...typeCallbackDefinitions, ...BUILTIN_ELEMENT_CALLBACKS }).map(([name, step]) => ({
          name,
          summary: `${step.title} (on an element)`
        })),
        ...Object.entries(BUILTIN_UTILITIES).map(([name, step]) => ({ name, summary: step.title }))
      ]);
    case 'code':
      return sorted(
        Object.entries(AUTHORING_CODES).map(([name, entry]) => ({ name, summary: `${entry.kind}: ${entry.means}` }))
      );
    case 'transformer':
      return sorted(Object.entries(BUILTIN_TRANSFORMERS).map(([name, entry]) => ({ name, summary: entry.title })));
    case 'helper':
      return sorted(Object.entries(HELPERS).map(([name, entry]) => ({ name, summary: entry.summary })));
    case 'filter':
      return sorted(Object.entries(FILTER_DOCS).map(([name, entry]) => ({ name, summary: entry.summary })));
    case 'function':
      return sorted(Object.entries(FUNCTION_DOCS).map(([name, entry]) => ({ name, summary: entry.summary })));
    case 'source':
      return sorted(GLOBAL_SOURCES.map(name => ({ name, summary: SOURCE_DOCS[name].summary })));
    case 'state':
      return sorted(STYLE_STATES.map(name => ({ name, summary: STYLE_STATE_MEANINGS[name] })));
    case 'pageField':
      return sorted(
        PAGE_SPEC_KEYS.map(name => ({ name, summary: PAGE_FIELD_SEE[name] ?? 'a field of a page (PageSpec)' }))
      );
  }
};

/** One thing a search found: what it is, its name as written, its line — and how well it answers the words asked. */
export interface SearchHit {
  kind: ExplainKind | 'field' | 'state';
  name: string;
  summary: string;
  /** How many of the words asked it holds (`searchScore`), its description and params read too: what ranks it. */
  score: number;
}

/**
 * What an entry says beyond its line, read by a search and never listed: an element's description, a step's or a
 * trigger's params. A run's "repeat list each item" missed `list`, whose description says it repeats a row once
 * per entry, and "escape key close" `onKey`, whose keys take `escape` — the search read their titles alone.
 */
const aboutOf = (kind: SearchHit['kind'], name: string): string => {
  if (kind !== 'element' && kind !== 'step' && kind !== 'trigger' && kind !== 'transformer') {
    return '';
  }

  const explained = explain(name).find(each => each.kind === kind);
  if (!explained) {
    return '';
  }

  const params = 'params' in explained ? explained.params.map(param => `${param.name} ${param.description ?? ''}`) : [];

  return [...('description' in explained ? [explained.description] : []), ...params].join(' ');
};

/** Words that say nothing of what is looked for. */
const EMPTY_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'who',
  'what',
  'how',
  'its',
  'is',
  'in',
  'of',
  'to',
  'on',
  'or',
  'it',
  'by',
  'an',
  'be'
]);

/** A name or a line as words: `atEnd` is "at end", `carousel-next` "carousel next", plurals as their word. */
export const searchWords = (text: string): string[] =>
  text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(word => word.length > 1 && !EMPTY_WORDS.has(word))
    .map(word => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));

/** How many of the words asked a text holds, its name counted twice: what ranks a hit. */
export const searchScore = (asked: readonly string[], name: string, summary: string): number => {
  const named = new Set(searchWords(name));
  const said = new Set(searchWords(summary));

  return asked.reduce((score, word) => score + (named.has(word) ? 2 : said.has(word) ? 1 : 0), 0);
};

/**
 * Everything authoring knows that the words describe — an element, a step, a trigger, a code, a helper, a filter, a
 * function, a global source, a field an element publishes (`carousel_<id>.atEnd`) — best first: the question "does
 * Plitzi have a way to…" answered in one call, where agents read the bundle's types for it.
 */
export const explainSearch = (text: string, limit = 10): SearchHit[] => {
  const asked = [...new Set(searchWords(text))];
  if (asked.length === 0) {
    return [];
  }

  const hits: Omit<SearchHit, 'score'>[] = [
    ...Object.values(EXPLAIN_KINDS).flatMap(listed => {
      const kind = explainKindOf(listed);

      return kind ? explainList(kind).map(entry => ({ kind, name: entry.name, summary: entry.summary })) : [];
    }),
    // Named as the style editor names it — `last` is "Last child" — so a search in CSS's words finds it.
    ...STYLE_STATES.map(state => ({
      kind: 'state' as const,
      name: state,
      summary: `${STYLE_STATE_LABELS[state]}: ${STYLE_STATE_MEANINGS[state]} — styles(name, { states: { '${state}': { … } } })`
    })),
    ...Object.entries(elementMarks).flatMap(([type, marks]) =>
      Object.entries(marks).map(([mark, what]) => ({
        kind: 'element' as const,
        name: type,
        summary: `${mark} — ${what}`
      }))
    ),
    ...Object.entries(elementPublishes).flatMap(([type, fields]) =>
      Object.entries(fields).map(([field, what]) => ({
        kind: 'field' as const,
        name: `${elementSourceTypes[type] ?? type}_<id>.${field === '…' ? '<field>' : field}`,
        summary: `${type}: ${what}`
      }))
    )
  ];

  return hits
    .map(hit => ({ ...hit, score: searchScore(asked, hit.name, `${hit.summary} ${aboutOf(hit.kind, hit.name)}`) }))
    .filter(hit => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit);
};

const valueText = (value: unknown): string => JSON.stringify(value);

const paramsText = (params: ParamInfo[]): string[] =>
  params.length === 0
    ? ['  (no params)']
    : params.map(
        param =>
          `  ${param.name}${param.required ? '' : '?'}: ${param.options ? param.options.map(option => `'${option}'`).join(' | ') : param.type}${param.default === undefined ? '' : ` = ${valueText(param.default)}`}${param.description ? ` — ${param.description}` : ''}`
      );

const stepPlace = (type: 'globalCallback' | 'callback' | 'utility', answeredBy: string[] = []): string => {
  if (type === 'callback') {
    return `on an element: ${answeredBy.join(', ')}`;
  }

  return type === 'utility' ? 'a utility' : 'a global callback';
};

const rulesText = (rules: Record<string, string | number>): string =>
  Object.entries(rules)
    .map(([name, value]) => `${name}: ${String(value)}`)
    .join('; ');

/** What an element is drawn with before any class — the page has no reset besides — and per sub-type instead. */
const drawnText = ({ own, subTypes }: NonNullable<Extract<Explanation, { kind: 'element' }>['drawn']>): string[] => [
  `Drawn with, before any class (no reset besides: write a 0 to take one off): ${Object.keys(own).length > 0 ? rulesText(own) : 'nothing of its own'}`,
  ...Object.entries(subTypes).map(([subType, rules]) => `  as ${subType}: ${rulesText(rules)}`)
];

/** One explanation as text, for a person or an agent reading a terminal. */
export const explanationText = (explanation: Explanation): string => {
  switch (explanation.kind) {
    case 'element':
      return [
        `${explanation.name} — element: ${explanation.label}. ${explanation.description}`,
        `Written: ${explanation.factory}${explanation.holdsChildren ? ', with children' : '; holds no children'}${explanation.inside ? `, only inside a ${explanation.inside}` : ''}${explanation.source ? `; publishes ${explanation.source}_<id>` : ''}`,
        ...(explanation.attributes.length > 0
          ? ['Attributes:']
          : ['Attributes: none of its own — what it is made of is its children']),
        ...explanation.attributes.map(
          attribute =>
            `  ${attribute.name}${attribute.values ? `: ${attribute.values.map(value => `'${value}'`).join(' | ')}` : ''}${attribute.default === undefined ? '' : ` = ${valueText(attribute.default)}`}`
        ),
        ...(explanation.publishes && explanation.source
          ? [
              `Its source, ${explanation.source}_<id>, holds:`,
              ...Object.entries(explanation.publishes).map(([field, what]) => `  .${field} — ${what}`)
            ]
          : []),
        ...(explanation.marks
          ? ['On the page:', ...Object.entries(explanation.marks).map(([mark, what]) => `  ${mark} — ${what}`)]
          : []),
        ...(explanation.drawn ? drawnText(explanation.drawn) : []),
        `Fires: ${explanation.triggers.join(', ')}`,
        `Answers: ${explanation.callbacks.join(', ')}`,
        ...(explanation.slots.length > 0 ? [`Slots: ${explanation.slots.join(', ')}`] : [])
      ].join('\n');
    case 'step':
      return [
        `${explanation.name} — step (${stepPlace(explanation.type, explanation.answeredBy)}): ${explanation.title}`,
        ...(explanation.builder ? [`Written: ${builderCall(explanation.builder)}`] : []),
        'Params:',
        ...paramsText(explanation.params),
        `Reads: ${explanation.reads.length > 0 ? `${explanation.reads.join(', ')} — named('x', …), then {{ x.${explanation.reads[0]} }} or when({ field: 'x.${explanation.reads[0]}', … })` : '(nothing)'}`
      ].join('\n');
    case 'trigger':
      return [
        `${explanation.name} — trigger: ${explanation.title}. Fired by ${Array.isArray(explanation.firedBy) ? explanation.firedBy.join(', ') : explanation.firedBy}.`,
        `Written: ${explanation.builder ? (BUILDER_SIGNATURES[explanation.builder] ?? `${explanation.builder}()`) : `on('${explanation.name}')`}; name it to read what it hands over — [named('x', …), …] then {{ x.field }}`,
        `Reads: ${explanation.reads.length > 0 ? explanation.reads.join(', ') : '(nothing)'}`,
        ...(explanation.params.length > 0 ? ['Params:', ...paramsText(explanation.params)] : [])
      ].join('\n');
    case 'code':
      return [
        `${explanation.name} — ${explanation.codeKind}: ${explanation.means}.`,
        // A suggestion is not a mistake: what it names is written the long way, and this is the short one.
        `${explanation.codeKind === 'suggested' ? 'The short way' : 'Write instead'}: ${explanation.fix}.`
      ].join('\n');
    case 'transformer':
      return [
        `${explanation.name} — transformer: ${explanation.title}. ${explanation.description}`,
        'Params:',
        ...paramsText(explanation.params)
      ].join('\n');
    case 'helper':
      return [
        `${explanation.name} — helper: ${explanation.summary}`,
        `Written: ${explanation.signature}`,
        `Example: ${explanation.example}`
      ].join('\n');
    case 'filter':
      return [
        `${explanation.name} — template filter: ${explanation.summary}`,
        `Written: {{ value|${explanation.signature} }}`,
        `Example: ${explanation.example}`
      ].join('\n');
    case 'function':
      return [
        `${explanation.name} — template function: ${explanation.summary}`,
        `Written: {{ ${explanation.signature} }}`,
        `Example: ${explanation.example}`
      ].join('\n');
    case 'source':
      return [
        `${explanation.name} — global source, read by every template by its name: ${explanation.summary}`,
        ...(explanation.fields.length > 0 ? [`Fields: ${explanation.fields.join(', ')} — no other`] : []),
        `Example: ${explanation.example}`
      ].join('\n');
    case 'pageField':
      return `${explanation.name} — a field of a page (PageSpec): what it means is written on PageSpec in @plitzi/sdk-authoring's types${explanation.see ? `; more of it — ${explanation.see}` : ''}`;
    case 'state':
      return [
        `${explanation.name} — a state a class styles (${explanation.label}): ${explanation.meaning}.`,
        `Written: styles(name, { states: { '${explanation.name}': { … } } }); its ::before or ::after in it: pseudos: { before: { states: { '${explanation.name}': { … } } } }; a part lit by a condition of its own instead: activeWhen(class, '{{ … }}')`
      ].join('\n');
  }
};
