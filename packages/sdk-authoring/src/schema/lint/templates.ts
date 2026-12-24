import { hasTemplateSyntax, inspectTemplate } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { COMPONENT_PROPS_SOURCE } from '@plitzi/sdk-shared/schema';

import { checkActionOutputReads } from './actionOutput';
import { checkConnectorAnswerReads } from './connectorAnswer';
import { checkShapedReads, globalFieldsRead, reportUnknownComputed, reportUnknownFlag } from './globalReads';
import { checkQueryAnswerReads } from './queryAnswer';
import { reportUnknownExperiment } from './variantsElements';
import { GLOBAL_SOURCES } from '../bindings';
import { didYouMean } from '../suggest';

import type { LintContext } from './context';
import type { GlobalRead } from './globalReads';

/** Where one template is evaluated, which decides the names it may read beyond the sources in scope. */
export type TemplateSite =
  /** A binding's `twigTemplate`: the bound value as `source`, the attribute's previous value as `sourceTo`. */
  | { kind: 'binding' }
  /** An attribute's `{{ token }}`: the route params of the page it renders on, flattened to bare names. */
  | { kind: 'attribute'; routeParams: readonly string[] }
  /** One of the space's computed values: the globals and the values declared before it. */
  | { kind: 'computed'; earlier: readonly string[] }
  /** A flow step's params: read in a scope of their own (the trigger's payload, earlier steps), so only syntax. */
  | { kind: 'step' };

/** The names a binding's template is handed besides the sources — see the `twigTemplate` transformer. */
const BINDING_NAMES = new Set(['source', 'sourceTo']);

const shorten = (template: string): string => (template.length > 80 ? `${template.slice(0, 77)}…` : template);

/**
 * A read of `props.<name>`: there is no `props` outside a component — it is what an instance hands in — and inside
 * one it holds exactly what the component declares, so a name it does not declare reads nothing.
 */
export const checkPropsRead = (ctx: LintContext, path: string, where: string, id?: string): void => {
  const [head, name] = path.split('.');
  if (head !== COMPONENT_PROPS_SOURCE) {
    return;
  }

  if (!ctx.component) {
    ctx.error(
      'props-outside-component',
      `${where} reads "${path}", but \`props\` exists only inside a component — it is what an instance of it hands in. Read the value from where it comes from, or make this part of a component.`,
      id
    );

    return;
  }

  const declared = Object.keys(ctx.component.props ?? {});
  if (name && !declared.includes(name)) {
    ctx.error(
      'prop-unknown',
      `${where} reads "props.${name}", which component "${ctx.component.id}" does not declare${didYouMean(name, declared) || '.'} Declare it: \`props: { ${name}: { type: 'text', description: '…' } }\`.`,
      id
    );
  }
};

/**
 * Every `computed.<name>` a template reads has to be one the space declares — and, inside a computed value, one
 * declared above it: they are evaluated in order, so a later one is not there yet.
 */
const checkComputedReads = (ctx: LintContext, reads: GlobalRead[], where: string, site: TemplateSite, id?: string) => {
  const readable = site.kind === 'computed' ? site.earlier : ctx.computed;
  for (const [source, name] of reads) {
    if (source !== 'computed' || readable.includes(name)) {
      continue;
    }

    if (site.kind === 'computed' && ctx.computed.includes(name)) {
      ctx.error(
        'computed-unknown',
        `${where} reads "computed.${name}", which is declared after it. Computed values are evaluated in order: move "${name}" above.`,
        id
      );
    } else {
      reportUnknownComputed(ctx, name, where, id);
    }
  }
};

/**
 * Every `flags.<name>` a template reads has to be a flag the space declares, and every `experiments.<name>` an
 * experiment one of its Variants elements chosen by chance runs: one it does not resolves to nothing, so the binding or the condition reading it
 * is silently off.
 */
const checkDeclaredReads = (ctx: LintContext, reads: GlobalRead[], where: string, id?: string) => {
  for (const [source, name] of reads) {
    if (source === 'flags' && !ctx.flags.includes(name)) {
      reportUnknownFlag(ctx, name, where, id);
    } else if (source === 'experiments' && !ctx.experiments.includes(name)) {
      reportUnknownExperiment(ctx, name, where, id);
    }
  }
};

/** One name a template reads, against what will be in scope where it renders. */
const checkName = (
  ctx: LintContext,
  name: string,
  template: string,
  where: string,
  site: TemplateSite,
  scope: ReadonlySet<string>,
  id?: string
): void => {
  if (GLOBAL_SOURCES.includes(name) || ctx.variables.has(name) || (name === COMPONENT_PROPS_SOURCE && ctx.component)) {
    return;
  }

  if (site.kind === 'computed') {
    ctx.error(
      'computed-reads-element',
      `${where} reads "${name}" in "${shorten(template)}". A computed value reads only the globals (${GLOBAL_SOURCES.join(', ')}) and the space's variables — it belongs to the whole space, so no element's source is around it. Compute from \`state\`, or bind the element's source on the element itself.`,
      id
    );

    return;
  }

  if (
    site.kind === 'binding' ? BINDING_NAMES.has(name) : site.kind === 'attribute' && site.routeParams.includes(name)
  ) {
    return;
  }

  const shortPrefix = ctx.sources.get(name);
  if (shortPrefix) {
    ctx.error(
      'template-short-source',
      `${where} reads "${name}" in "${shorten(template)}". Inside a template a source is named in full — write "${shortPrefix}_${name}" where it says "${name}". (A binding's own \`source\` is completed for you; a template is read as written.)${shortPrefix === 'list' ? ' A list’s row and its position are `r.item` and `r.index` — written in a template too, they are completed.' : ''}`,
      id
    );

    return;
  }

  const separator = name.indexOf('_');
  const sourceId = separator === -1 ? '' : name.slice(separator + 1);
  const prefix = ctx.sources.get(sourceId);
  if (prefix && name === `${prefix}_${sourceId}`) {
    if (!scope.has(sourceId)) {
      ctx.error(
        'template-source-out-of-scope',
        `${where} reads "${name}" in "${shorten(template)}", but "${sourceId}" is not around it. An element's source reaches only the elements inside it — move this one into "${sourceId}", or read the value through something both can see, like \`state\`.`,
        id
      );
    }

    return;
  }

  const sourceNames = [...ctx.sources].map(([key, value]) => `${value}_${key}`);
  // An element's id may hold a `-`, and so does its source's name: a template reads `list_study-plans` whole — a `-`
  // between two letters is part of a name, a minus needs spaces (`a - b`). Said, so the suggestion is not mistrusted.
  const hyphenated = sourceNames.find(source => source.includes('-') && source.replaceAll('-', '_') === name);
  const known = [...GLOBAL_SOURCES, ...ctx.variables, ...sourceNames];
  const flattened =
    site.kind === 'attribute'
      ? ` A query parameter is \`navigation.queryParams.${name}\`${site.routeParams.length > 0 ? `; this page's route params are ${site.routeParams.join(', ')}` : ''}.`
      : ' The bound value is `source`.';
  ctx.error(
    'template-unknown-name',
    `${where} reads "${name}" in "${shorten(template)}", which nothing here answers to${hyphenated ? `. The source is "${hyphenated}", spelled with its \`-\`: a template reads a \`-\` between two letters as part of the name (a minus is written with spaces, \`a - b\`).` : didYouMean(name, known) || '.'} A template reads the globals (${GLOBAL_SOURCES.join(', ')}), the space's variables, and an element's source named in full (\`list_rows\`, \`apiContainer_posts\`) from inside that element.${flattened}`,
    id
  );
};

/**
 * A template read the way the runtime will read it: refused when the interpreter would read past part of it — it
 * renders a value nobody wrote — and, where the scope is known, when a name in it is one nothing will answer.
 *
 * Names are held only when the source catalogue was supplied: without it an element's source cannot be told from a
 * typo, and the composed surface always supplies it.
 */
export const checkTemplate = (
  ctx: LintContext,
  template: string,
  where: string,
  site: TemplateSite,
  scope: ReadonlySet<string> = new Set(),
  id?: string
): void => {
  if (!hasTemplateSyntax(template)) {
    return;
  }

  const { issues, freeNames, notes } = inspectTemplate(template);
  for (const note of notes) {
    ctx.warn('template-or-value', `${where}: in "${shorten(template)}", ${note}.`, id);
  }

  const reads = globalFieldsRead(template);
  checkComputedReads(ctx, reads, where, site, id);
  checkDeclaredReads(ctx, reads, where, id);
  checkShapedReads(ctx, reads, where, id);
  // A root, not a field: `item.props.title` reads a record's own `props`.
  for (const [path] of template.matchAll(/(?<![\w.])props\.[A-Za-z_][A-Za-z0-9_]*/g)) {
    checkPropsRead(ctx, path, where, id);
  }
  if (issues.length > 0) {
    ctx.error(
      'template-unreadable',
      `${where}: the template "${shorten(template)}" cannot be read as written — ${issues.join('; ')}. The interpreter would skip what it cannot read and render a value nobody wrote.`,
      id
    );

    return;
  }

  checkActionOutputReads(ctx, template, where, id);
  checkConnectorAnswerReads(ctx, template, where, id);
  checkQueryAnswerReads(ctx, template, where, id);

  if (!ctx.catalogs.sourceTypes || site.kind === 'step') {
    return;
  }

  for (const name of freeNames) {
    checkName(ctx, name, template, where, site, scope, id);
  }
};

/** The space's computed values: names a template can say, each a template reading only globals and those above it. */
export const lintComputed = (ctx: LintContext): void => {
  const declared: string[] = [];
  for (const [name, template] of Object.entries(ctx.schema.settings.computed ?? {})) {
    const where = `Computed value "${name}"`;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      ctx.error(
        'computed-name',
        `${where} is not a name a template can read as \`computed.${name}\`. Use letters, digits and "_", starting with a letter: "${name.replace(/[^A-Za-z0-9_]/g, '_')}".`
      );
    } else if (typeof template !== 'string' || !template.includes('{{')) {
      ctx.error(
        'computed-not-template',
        `${where} is ${JSON.stringify(template)}. A computed value is a template: '{{ state.x * 2 }}'.`
      );
    } else {
      checkTemplate(ctx, template, where, { kind: 'computed', earlier: [...declared] });
    }

    declared.push(name);
  }
};
