import { serverTemplatesByType } from '@plitzi/sdk-elements/elements/declarations';
import { transformerFits, transformerTargetOf } from '@plitzi/sdk-shared/dataSource';
import { hasTemplateSyntax, hasValidToken } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { cssPropertyName, isCssProperty, isCustomProperty, suggestCssProperty } from '../../style';
import { boundAttribute } from '../bindings';
import { BINDING_CATEGORIES, paramIssue } from '../guard';
import { didYouMean } from '../suggest';
import { stringsIn } from './context';
import { checkGlobalRead } from './globalReads';
import { checkQueryAnswerSource, PROVIDER } from './queryAnswer';
import { checkPropsRead, checkTemplate } from './templates';

import type { LintContext } from './context';
import type { Element, ElementBinding } from '@plitzi/sdk-shared';

/** Types whose content is prose, where a `{{ }}` is far more often a sample of code than a template. */
export const PROSE_TYPES = new Set(['markdown', 'richText', 'blockHtml', 'blockJsx', 'nodeHtml']);

/**
 * Sources already known on the first render — what a flow wrote, the route, the space's variables, the theme, what the
 * space computes. A condition on them resolves in the render that paints the element, so it has no frame to flash in.
 */
export const SETTLED_SOURCES = new Set(['state', 'navigation', 'variables', 'theme', 'computed']);

export const shorten = (value: string): string => (value.length > 80 ? `${value.slice(0, 77)}…` : value);

export const bindingsOf = (element: Element): { category: string; binding: ElementBinding }[] =>
  Object.entries(element.definition.bindings ?? {}).flatMap(([category, list]) =>
    list.map(binding => ({ category, binding }))
  );

/**
 * Every binding's shape and transformers: a category that exists, visibility where visibility is read, transformers
 * that exist with params they take, templates read the way the runtime reads them, and a template's TEXT never
 * handed to an attribute that holds a list.
 */
export const checkBindings = (ctx: LintContext, element: Element, where: string): void => {
  const catalog = ctx.catalogs.transformers;
  const defaults = ctx.catalogs.defaultAttributes?.[element.definition.type] ?? {};
  const names = ctx.attributeNamesFor(element);
  const scope = ctx.scope(element.id);
  for (const { category, binding } of bindingsOf(element)) {
    const at = `${where}: the binding of "${binding.to}"`;
    if (!(BINDING_CATEGORIES as readonly string[]).includes(category)) {
      ctx.error(
        'binding-category',
        `${at}: \`category\` is "${category}"${didYouMean(category, BINDING_CATEGORIES) || '.'} It is one of ${BINDING_CATEGORIES.map(item => `'${item}'`).join(', ')}.`,
        element.id
      );
      continue;
    }

    // An element's source reaches only the elements inside it; bound from anywhere else it resolves to nothing. The
    // name itself — that some element publishes it — is the structural validator's.
    const head = binding.source.split('.')[0];
    checkPropsRead(ctx, binding.source, at, element.id);
    checkGlobalRead(ctx, binding.source, at, element.id);
    const providerId = head.slice(head.indexOf('_') + 1);
    const prefix = ctx.sources.get(providerId);
    if (prefix && head === `${prefix}_${providerId}` && !scope.has(providerId)) {
      ctx.error(
        'binding-source-out-of-scope',
        `${at} reads "${binding.source}", but "${providerId}" is not around it. An element's source reaches only the elements inside it — move this one into "${providerId}", or read the value through something both can see, like \`state\`.`,
        element.id
      );
    }

    if (binding.to === 'visibility' && category === 'attributes') {
      ctx.error(
        'visibility-as-attribute',
        `${where} binds "visibility" as an attribute, which no element reads — it would stay on screen. Write \`visible: '${binding.source}'\` on the element (or \`visible: { source: '${binding.source}', template }\`).`,
        element.id
      );
    }

    // `className` is never written as an attribute, but every element hands it to its root: bound, it is how a class
    // follows the data.
    const unread =
      binding.to !== 'visibility' && binding.to !== 'className' && !names?.includes(boundAttribute(binding.to));
    if (category === 'attributes' && names && unread) {
      // A style is bound by the property it sets, in its own category — a custom one when the class keeps the palette.
      const styled = binding.to === 'style' || isCssProperty(binding.to) || isCustomProperty(binding.to);
      const how = styled
        ? ` A style is bound in the \`style\` category, one property at a time — \`bindTemplate('${binding.to === 'style' ? 'background-color' : binding.to}', '${binding.source}', '{{ source }}', { category: 'style' })\` — or a custom property its class reads: \`'--who'\` beside \`background-color: var(--who)\`.`
        : ` It reads ${names.join(', ')}.`;
      ctx.error(
        'binding-target-unknown',
        `${at} lands on "${binding.to}", which a "${element.definition.type}" never reads — the value arrives and nothing shows it${(!styled && didYouMean(binding.to, names)) || '.'}${how}`,
        element.id
      );
    }

    // A class and a variant are the element's state: anywhere else they never reach it — a class bound in `style` was
    // written as `style="base:qa-b"` and the element kept its own (a run's report).
    const misplaced = binding.transformers?.find(({ action }) => !transformerFits(action, category, binding.to));
    if (misplaced?.action === 'styleSelector') {
      ctx.error(
        'style-selector-target',
        `${at} runs \`styleSelector\`, which names a class, in the \`${category}\` category — the class never reaches the element. A class is its state at the slot it dresses: ${transformerTargetOf('styleSelector') ?? ''}. A variant of the class it wears is \`variantFrom\`.`,
        element.id
      );
    } else if (misplaced) {
      ctx.error(
        'style-variant-target',
        `${at} runs \`styleVariant\`, which picks the variants an element's classes use, in the \`${category}\` category — they never reach the element. They are its state: ${transformerTargetOf('styleVariant') ?? ''} — what \`variantFrom\` writes.`,
        element.id
      );
    } else if (category === 'style' && !isCustomProperty(binding.to) && !isCssProperty(cssPropertyName(binding.to))) {
      // The category writes the element's inline CSS, property by property: anything else lands there as text.
      const property = suggestCssProperty(binding.to);
      ctx.error(
        'binding-style-target-unknown',
        `${at} is a \`style\` binding, and "${binding.to}" is no CSS property — the category writes the element's inline CSS, so it lands as \`style="${binding.to}:…"\` and styles nothing.${property ? ` Did you mean "${property}"?` : ''} Bind a property (\`'background-color'\`) or a custom one its class reads (\`'--who'\`); to switch the class, \`category: 'initialState'\` at \`to: 'styleSelectors.base'\`.`,
        element.id
      );
    }

    for (const transformer of binding.transformers ?? []) {
      if (catalog && !Object.hasOwn(catalog, transformer.action)) {
        const names = Object.keys(catalog);
        ctx.error(
          'unknown-transformer',
          `${at} runs the transformer "${transformer.action}", which does not exist${didYouMean(transformer.action, names) || '.'} The transformers are ${names.join(', ')}.`,
          element.id
        );
        continue;
      }

      if (catalog) {
        // A flag param is offered as the words 'true'/'false', and the runtime reads a real boolean the same way.
        const params = Object.fromEntries(
          Object.entries(transformer.params).map(([key, value]) => [
            key,
            typeof value === 'boolean' ? String(value) : value
          ])
        );
        const issue = paramIssue(params, catalog[transformer.action], `${at}, transformer "${transformer.action}"`);
        if (issue) {
          ctx.error('transformer-params', issue, element.id);
        }
      }

      const template: unknown = transformer.params.template;
      if (transformer.action === 'twigTemplate' && typeof template === 'string') {
        const at = `${where}: a binding of "${binding.to}"`;
        checkTemplate(ctx, template, at, { kind: 'binding' }, scope, element.id);
        // The first transformer reads the source itself; a later one, what the one before it made of it.
        if (transformer === binding.transformers?.[0]) {
          checkQueryAnswerSource(ctx, template, binding.source, at, element.id);
        }
      }
    }

    // A template renders TEXT unless it hands over its value, and a list keeps only arrays: it rendered nothing.
    const declared = defaults[binding.to];
    const last = binding.transformers?.at(-1);
    if (
      category === 'attributes' &&
      typeof declared === 'object' &&
      declared !== null &&
      last?.action === 'twigTemplate' &&
      last.params.returnMode !== 'value'
    ) {
      ctx.error(
        'template-text-into-value',
        `${where} binds "${binding.to}" through a template, which renders text — and "${binding.to}" holds ${Array.isArray(declared) ? 'a list' : 'an object'}. Give the transformer \`returnMode: 'value'\` (\`bindTemplate('${binding.to}', source, template, { returns: 'value' })\`) so a single \`{{ expression }}\` hands over the value itself.`,
        element.id
      );
    }

    // A true/false attribute fed text: "false" is a word, and a word is on — a run's arrow stayed disabled at
    // every index, React warning in the console and nothing in authoring.
    const onOff = typeof declared === 'boolean' || (declared === undefined && ON_OFF_ATTRIBUTES.has(binding.to));
    if (category === 'attributes' && onOff && last?.action === 'twigTemplate' && last.params.returnMode !== 'value') {
      ctx.error(
        'template-text-into-value',
        `${where} binds "${binding.to}", a true/false attribute, through a template that renders text: "false" is a word, and "${binding.to}" is on whatever word it gets. Hand over the value: \`bindTemplate('${binding.to}', source, '{{ … }}', { returns: 'value' })\`.`,
        element.id
      );
    }
  }
};

/** The attributes HTML reads as on by being there at all, whatever their value. */
const ON_OFF_ATTRIBUTES = new Set([
  'disabled',
  'checked',
  'hidden',
  'open',
  'required',
  'readOnly',
  'selected',
  'multiple',
  'autoFocus',
  'inert'
]);

/** A sample of an answer, shown by the builder: what it holds is content, never a template. */
const DATA_ATTRIBUTES = new Set(['mockData']);

/**
 * A `{{ }}` inside an attribute that is an object or a list: only an attribute that is TEXT is interpolated — by the
 * browser as it renders, and an object is handed over as it is, by the page server too — so the braces arrive as
 * written wherever the value goes: a provider's `input`, a list's `items`, a plugin's settings. A provider's `input`
 * has its own advice (`checkWrittenInput`).
 */
const checkTemplateInValue = (
  ctx: LintContext,
  element: Element,
  where: string,
  name: string,
  value: unknown
): void => {
  const isProviderInput = element.definition.type === 'apiContainer' && name === 'input';
  const template = stringsIn(value).find(hasTemplateSyntax);
  if (template === undefined || DATA_ATTRIBUTES.has(name) || isProviderInput) {
    return;
  }

  ctx.error(
    'template-in-value',
    `${where}: its "${name}" holds "${shorten(template)}" inside ${Array.isArray(value) ? 'a list' : 'an object'}, which is never evaluated — only an attribute that is text is, and this one is handed over as written. Bind "${name}" instead, evaluated where it renders: \`bindTemplate('${name}', source, '{{ … }}', { returns: 'value' })\`.`,
    element.id
  );
};

/**
 * An attribute's `{{ token }}` against what the attribute will see when it renders — and a condition in an attribute,
 * which is used as written: an attribute only resolves a name with filters.
 */
export const checkAttributeTemplates = (ctx: LintContext, element: Element, where: string): void => {
  if (PROSE_TYPES.has(element.definition.type)) {
    return;
  }

  // What the page server evaluates against a context of its own: a provider's `notFound`, read against its answer.
  const evaluated = serverTemplatesByType[element.definition.type] ?? [];
  const rendered = Object.fromEntries(Object.entries(element.attributes).filter(([name]) => !evaluated.includes(name)));
  for (const name of evaluated) {
    const value = element.attributes[name];
    if (typeof value === 'string' && value !== '') {
      checkTemplate(ctx, value, `${where}: its "${name}"`, { kind: 'binding' }, ctx.scope(element.id), element.id);
      checkQueryAnswerSource(ctx, value, `${PROVIDER}${element.id}`, `${where}: its "${name}"`, element.id);
    }
  }

  for (const [name, value] of Object.entries(rendered)) {
    if (typeof value !== 'string') {
      checkTemplateInValue(ctx, element, where, name, value);
    } else if (hasTemplateSyntax(value) && !hasValidToken(value)) {
      ctx.warn(
        'template-never-resolved',
        `${where} carries "${shorten(value)}", which is never resolved: an attribute only reads a name with filters (\`{{ post.slug|upper }}\`). Move the expression into a binding's \`twigTemplate\`, where it is evaluated in full.`,
        element.id,
        { value }
      );
    }
  }

  const routeParams = ctx.routeParams(element.id);
  const scope = ctx.scope(element.id);
  for (const [name, value] of Object.entries(rendered)) {
    if (typeof value === 'string' && hasValidToken(value)) {
      checkTemplate(ctx, value, `${where}: its "${name}"`, { kind: 'attribute', routeParams }, scope, element.id);
    }
  }
};
