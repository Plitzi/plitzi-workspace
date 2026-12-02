import { longerStyleShape as shapeOf } from '@plitzi/sdk-authoring';

import { eachNode, literalOf, placeOf, propertyName, textOf } from '../ast';
import { finding, fixable } from '../catalog';
import { commentBetween } from '../edits';

import type { LintFinding, Rule, SpaceSourceFile } from '../types';
import type TypeScript from 'typescript';

type Ts = typeof TypeScript;

/**
 * The object's one property and its value as authoring reads the shape: a literal as it is, and anything computed as a
 * string — a rule set that authored with it held one value there, never a value per breakpoint (that is refused inside
 * `desktop`). An object or a list written out is not a value.
 */
const shapeInput = (ts: Ts, object: TypeScript.ObjectLiteralExpression): Record<string, unknown> | undefined => {
  if (object.properties.length !== 1) {
    return undefined;
  }

  const [only] = object.properties;
  const key = ts.isPropertyAssignment(only) ? propertyName(ts, only.name) : undefined;
  if (key === undefined || !ts.isPropertyAssignment(only)) {
    return undefined;
  }

  const inner = only.initializer;
  if (!ts.isObjectLiteralExpression(inner)) {
    return key === 'css' ? { css: {} } : undefined;
  }

  const rules: Record<string, unknown> = {};
  for (const property of inner.properties) {
    const name = ts.isPropertyAssignment(property) ? propertyName(ts, property.name) : undefined;
    if (name === undefined || !ts.isPropertyAssignment(property)) {
      return undefined;
    }

    const value = property.initializer;
    if (ts.isObjectLiteralExpression(value) || ts.isArrayLiteralExpression(value)) {
      rules[name] = literalOf(ts, value)?.value ?? {};
    } else {
      rules[name] = '';
    }
  }

  return { [key]: rules };
};

/** Where a style's shape is read: the rules of a `styles(…)` call, and what a `css` property holds. */
const isStyleShapeSite = (ts: Ts, object: TypeScript.ObjectLiteralExpression): 'styles' | 'css' | undefined => {
  const parent = object.parent;
  if (
    ts.isCallExpression(parent) &&
    ts.isIdentifier(parent.expression) &&
    parent.expression.text === 'styles' &&
    parent.arguments[1] === object
  ) {
    return 'styles';
  }

  return ts.isPropertyAssignment(parent) && propertyName(ts, parent.name) === 'css' && parent.initializer === object
    ? 'css'
    : undefined;
};

const MEANS = {
  'css-only': 'Write the rules directly — `styles(name, { … })`: a style that is only `{ css: … }` says nothing more',
  'desktop-only':
    'Write the rules directly — `css: { … }`: plain rules are the desktop’s, so `{ desktop: … }` alone says nothing more'
} as const;

const finds = (
  ts: Ts,
  source: SpaceSourceFile,
  object: TypeScript.ObjectLiteralExpression,
  site: 'styles' | 'css'
): LintFinding | undefined => {
  const input = shapeInput(ts, object);
  const shape = input ? shapeOf(input) : undefined;
  // `{ css }` is a style's shape, read only where a style is: an element's `css` holding `{ css }` is not one.
  if (!shape || (shape === 'css-only' && site !== 'styles')) {
    return undefined;
  }

  const [only] = object.properties;
  const inner = ts.isPropertyAssignment(only) ? only.initializer : undefined;
  const each = finding('longer-style-shape', `${MEANS[shape]}.`, placeOf(source, object));
  // The wrapper's own text — its braces and its key — is all that goes: a comment in it would go with it.
  const wrapperHasComment =
    !inner ||
    commentBetween(ts, source.text, object.getStart(source.sourceFile), inner.getStart(source.sourceFile)) ||
    commentBetween(ts, source.text, inner.getEnd(), object.getEnd());

  return inner && !wrapperHasComment
    ? fixable(each, [{ start: object.getStart(source.sourceFile), end: object.getEnd(), text: textOf(source, inner) }])
    : each;
};

export const longerStyleShape: Rule = ({ ts, files }) =>
  files.flatMap(source => {
    const found: LintFinding[] = [];
    eachNode(ts, source.sourceFile, node => {
      if (!ts.isObjectLiteralExpression(node)) {
        return;
      }

      const site = isStyleShapeSite(ts, node);
      const each = site ? finds(ts, source, node, site) : undefined;
      if (each) {
        found.push(each);
      }
    });

    return found;
  });
