import { explainList } from '@plitzi/sdk-authoring';

import { endLineOf, eachNode, placeOf } from '../ast';
import { finding } from '../catalog';

import type { LintFinding, Rule, SourcePlace, SpaceSourceFile } from '../types';
import type TypeScript from 'typescript';

type Ts = typeof TypeScript;

/** A tree shorter than this is a line or two that happen to match, not a piece of the page written again. */
const MIN_LINES = 8;

/** Lines a helper would spare, below which a copy is cheaper to read than a function to look up. */
const MIN_SPARED = 20;

/**
 * A tree's structure with what it says left out: every string, number and template is one mark, and every name,
 * key and call is kept — two copies that differ only in their texts, ids and sources read alike.
 */
const shapeOf = (ts: Ts, root: TypeScript.Node): string => {
  const parts: string[] = [];
  const walk = (node: TypeScript.Node): void => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateExpression(node) ||
      ts.isNumericLiteral(node)
    ) {
      parts.push('_');

      return;
    }

    if (ts.isIdentifier(node)) {
      parts.push(node.text);

      return;
    }

    parts.push(`${String(node.kind)}(`);
    ts.forEachChild(node, walk);
    parts.push(')');
  };
  walk(root);

  return parts.join(' ');
};

interface Copy {
  source: SpaceSourceFile;
  node: TypeScript.CallExpression;
  place: SourcePlace;
  lines: number;
}

const within = (inner: Copy, outer: Copy): boolean =>
  inner.source === outer.source &&
  inner.node.getStart(inner.source.sourceFile) >= outer.node.getStart(outer.source.sourceFile) &&
  inner.node.getEnd() <= outer.node.getEnd();

/**
 * The same element tree written out again — eight lines or more, in any file of the space, differing only in what it
 * says. A copy is a place somebody changes and the others miss; a function that takes what differs writes the same
 * elements, so the space is the same with it. The largest trees first, and a tree inside one already said is not
 * said again. A tree a `map` writes once per row is one tree.
 */
export const repeatedElements: Rule = ({ ts, files }) => {
  const elements = new Set([...explainList('element').map(entry => entry.name), 'component']);
  const byShape = new Map<string, Copy[]>();
  for (const source of files) {
    eachNode(ts, source.sourceFile, node => {
      if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression) || !elements.has(node.expression.text)) {
        return;
      }

      const place = placeOf(source, node);
      const lines = endLineOf(source, node) - place.line + 1;
      if (lines < MIN_LINES) {
        return;
      }

      const shape = shapeOf(ts, node);
      byShape.set(shape, [...(byShape.get(shape) ?? []), { source, node, place, lines }]);
    });
  }

  const groups = [...byShape.values()]
    .filter(copies => copies.length > 1 && (copies.length - 1) * copies[0].lines >= MIN_SPARED)
    .sort((a, b) => (b.length - 1) * b[0].lines - (a.length - 1) * a[0].lines);
  const said: Copy[] = [];
  const found: LintFinding[] = [];
  for (const copies of groups) {
    if (copies.every(copy => said.some(outer => within(copy, outer)))) {
      continue;
    }

    said.push(...copies);
    const [first, ...others] = copies;
    const type = first.node.expression.getText(first.source.sourceFile);
    found.push(
      finding(
        'repeated-elements',
        `This ${type} tree is written ${String(copies.length)} times (${String(first.lines)} lines each), differing only in what it says: write it once as a function that takes what differs — \`const row = (id: string, label: string) => ${type}({ … })\` — and call it where each copy is. The elements, their ids among them, are the same.`,
        first.place,
        others.map(copy => copy.place)
      )
    );
  }

  return found;
};
