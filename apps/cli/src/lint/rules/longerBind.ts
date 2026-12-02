import { bindTemplate, explainList, MAIN_ATTRIBUTES, shorterBindings } from '@plitzi/sdk-authoring';

import { keyText, quoted } from '../../fix/sourceEdits/ast';
import { eachNode, hasCommentInside, isPlainString, literalOf, placeOf, propertyName, textOf } from '../ast';
import { finding, fixable } from '../catalog';
import { rewriteProperties } from '../edits';

import type { LintFinding, Rule, SpaceSourceFile } from '../types';
import type { BindingSpec, ShorterBindings } from '@plitzi/sdk-authoring';
import type TypeScript from 'typescript';

type Ts = typeof TypeScript;

/**
 * The binding helpers whose binding is element state, never an attribute: one of them beside the main attribute's
 * binding leaves it free to be `from`. Any other call in a `bind` is a binding the rule cannot read, and the element is
 * left as it is.
 */
const STATE_HELPERS: ReadonlySet<string> = new Set(['variantFrom', 'visibleWhen', 'hiddenWhen']);

/** What stands for a source the rule does not read: authoring reads only whether there is one. */
const UNREAD_SOURCE = 'source';

/** One entry of a `bind` array as authoring reads it, and the text it was written with. */
interface Entry {
  binding: BindingSpec;
  /** The source as written: `'post.title'`, `` `${r.item}.title` ``. */
  sourceText: string;
  /** The template as written, for a `bindTemplate(…)` call. */
  templateText?: string;
  /** Its `to` as written, for the map. */
  to?: string;
}

const entryOf = (ts: Ts, source: SpaceSourceFile, node: TypeScript.Expression): Entry | undefined => {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    const name = node.expression.text;
    if (STATE_HELPERS.has(name)) {
      return { binding: { to: name, source: UNREAD_SOURCE, category: 'initialState' }, sourceText: '' };
    }

    if (name !== 'bindTemplate' || node.arguments.length !== 3) {
      return undefined;
    }

    const [to, from, template] = node.arguments;

    if (!isPlainString(ts, to) || !isPlainString(ts, template)) {
      return undefined;
    }

    return {
      binding: bindTemplate(to.text, isPlainString(ts, from) ? from.text : UNREAD_SOURCE, template.text),
      sourceText: textOf(source, from),
      templateText: textOf(source, template)
    };
  }

  if (!ts.isObjectLiteralExpression(node)) {
    return undefined;
  }

  const binding: Record<string, unknown> = {};
  let sourceText = '';
  for (const property of node.properties) {
    const key = ts.isPropertyAssignment(property) ? propertyName(ts, property.name) : undefined;
    if (key === undefined || !ts.isPropertyAssignment(property)) {
      return undefined;
    }

    const value = property.initializer;
    if (key === 'source') {
      binding.source = isPlainString(ts, value) ? value.text : UNREAD_SOURCE;
      sourceText = textOf(source, value);
      continue;
    }

    const literal = literalOf(ts, value);
    // `to`, a category and a transformer are read as written; anything else counts as being there.
    if ((key === 'to' || key === 'category' || key === 'transformers') && !literal) {
      return undefined;
    }

    binding[key] = literal ? literal.value : true;
  }

  const { to } = binding;
  if (typeof to !== 'string' || typeof binding.source !== 'string') {
    return undefined;
  }

  // Every key was read above and `to` and `source` are strings: the shape authoring's own `BindingSpec` has, whose
  // other fields `shorterBindings` checks one by one before it offers anything.
  return { binding: binding as unknown as BindingSpec, sourceText, to };
};

/** The props a factory call writes: its last argument, when it is an object. */
const propsOf = (ts: Ts, call: TypeScript.CallExpression): TypeScript.ObjectLiteralExpression | undefined => {
  const last = call.arguments.at(-1);

  return last && ts.isObjectLiteralExpression(last) ? last : undefined;
};

const has = (ts: Ts, props: TypeScript.ObjectLiteralExpression, key: string): boolean =>
  props.properties.some(property => propertyName(ts, property.name) === key);

/** Whether the call writes its main attribute: `text('', …)`, or the attribute among its props. */
const writesMain = (
  ts: Ts,
  call: TypeScript.CallExpression,
  props: TypeScript.ObjectLiteralExpression,
  type: string
): boolean => {
  const main = Object.hasOwn(MAIN_ATTRIBUTES, type) ? MAIN_ATTRIBUTES[type] : undefined;
  if (!main) {
    return false;
  }

  // Content given first only when it is written as text: a name there may as well hold the element's children.
  const [first] = call.arguments;
  const contentFirst =
    main === 'content' && call.arguments.length === 2 && (isPlainString(ts, first) || ts.isTemplateExpression(first));

  return contentFirst || has(ts, props, main);
};

/** `bind`'s new text, with `from` and `as` after it: what replaces the `bind` property. */
const rewritten = (
  entries: readonly Entry[],
  array: TypeScript.ArrayLiteralExpression,
  source: SpaceSourceFile,
  shorter: ShorterBindings
): string => {
  const kept = shorter.from ? entries.slice(0, -1) : entries;
  const keptNodes = shorter.from ? array.elements.slice(0, -1) : array.elements;
  const parts: string[] = [];
  if (kept.length > 0) {
    parts.push(
      shorter.map
        ? `bind: { ${kept.map(entry => `${keyText(entry.to ?? '')}: ${entry.sourceText}`).join(', ')} }`
        : `bind: [${keptNodes.map(node => textOf(source, node)).join(', ')}]`
    );
  }

  const main = entries.at(-1);
  if (shorter.from && main) {
    parts.push(`from: ${main.sourceText}`);
    if (shorter.from.as !== undefined) {
      parts.push(`as: ${main.templateText ?? quoted(shorter.from.as)}`);
    }
  }

  return parts.join(', ');
};

/** What to write instead, with the element's own names: the person reading it changes that line, nothing else. */
const messageOf = (
  shorter: ShorterBindings,
  entries: readonly Entry[],
  type: string,
  main: string | undefined
): string => {
  const said: string[] = [];
  const last = entries.at(-1);
  if (shorter.from && last) {
    const as = shorter.from.as === undefined ? '' : `, as: ${last.templateText ?? `'${shorter.from.as}'`}`;
    said.push(
      `\`${main ?? 'its main attribute'}\` is what this ${type} shows: write \`from: ${last.sourceText}${as}\` and take it out of \`bind\`, which keeps the other attributes`
    );
  }

  if (shorter.map) {
    const kept = shorter.from ? entries.slice(0, -1) : entries;
    const map = kept.map(entry => `${entry.to ?? ''}: ${entry.sourceText}`).join(', ');
    said.push(
      `write the bindings as the map — \`bind: { ${map} }\` — the array is for a binding with a category, a transformer or a condition`
    );
  }

  const text = said.join('; ');

  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

export const longerBind: Rule = ({ ts, files }) => {
  const elements = new Set(explainList('element').map(entry => entry.name));

  return files.flatMap(source => {
    const found: LintFinding[] = [];
    eachNode(ts, source.sourceFile, node => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression) || !elements.has(node.expression.text)) {
        return;
      }

      const type = node.expression.text;
      const props = propsOf(ts, node);
      const bind = props?.properties.find(property => propertyName(ts, property.name) === 'bind');
      // A spread may hold the main attribute, `from` or a `bind` of its own: what the call says is not all there is.
      if (
        !props ||
        !bind ||
        !ts.isPropertyAssignment(bind) ||
        !ts.isArrayLiteralExpression(bind.initializer) ||
        props.properties.some(property => ts.isSpreadAssignment(property))
      ) {
        return;
      }

      const array = bind.initializer;
      const entries = array.elements.map(element => entryOf(ts, source, element));
      if (entries.length === 0 || entries.some(entry => entry === undefined)) {
        return;
      }

      const read = entries.flatMap(entry => (entry ? [entry] : []));
      const shorter = shorterBindings(
        {
          type,
          writesMain: writesMain(ts, node, props, type),
          saysFrom: has(ts, props, 'from') || has(ts, props, 'as')
        },
        read.map(entry => entry.binding)
      );
      if (!shorter) {
        return;
      }

      const main = Object.hasOwn(MAIN_ATTRIBUTES, type) ? MAIN_ATTRIBUTES[type] : undefined;
      const code = shorter.from ? 'main-attribute-in-bind' : 'plain-bind-array';
      const each = finding(code, messageOf(shorter, read, type, main), placeOf(source, bind));
      const fix = hasCommentInside(ts, source, array)
        ? undefined
        : rewriteProperties(ts, source, props, new Map([[bind, rewritten(read, array, source, shorter)]]), new Set());
      // A `bindTemplate(…)` made `from` and `as` may have been the file's last: its import goes once nothing reads it.
      const last = array.elements.at(-1);
      const orphans =
        shorter.from && last && ts.isCallExpression(last) && ts.isIdentifier(last.expression)
          ? [last.expression.text]
          : [];
      found.push(fix ? fixable(each, fix, orphans) : each);
    });

    return found;
  });
};
