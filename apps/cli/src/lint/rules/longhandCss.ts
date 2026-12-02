import { cssPropertyName, cssShorthands, isCssProperty, isCustomProperty, shorthandFolds } from '@plitzi/sdk-authoring';

import { keyText, quoted } from '../../fix/sourceEdits/ast';
import { eachNode, inStyleContext, isPlainString, placeOf, propertyName } from '../ast';
import { finding, fixable } from '../catalog';
import { rewriteProperties } from '../edits';

import type { LintFinding, Rule } from '../types';
import type TypeScript from 'typescript';

const SHORTHANDS = new Set(cssShorthands);

/** A key a rule set may hold: a CSS property, a shorthand or a custom property, in either spelling. */
const isCssKey = (key: string): boolean => {
  const property = cssPropertyName(key);

  return isCssProperty(property) || SHORTHANDS.has(property) || isCustomProperty(property);
};

/** `border-bottom` in the spelling the replaced key was written in: `borderBottom` beside `borderBottomWidth`. */
const spelled = (shorthand: string, like: string): string =>
  like.includes('-') ? shorthand : shorthand.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

export const longhandCss: Rule = ({ ts, files }) =>
  files.flatMap(source => {
    const found: LintFinding[] = [];
    eachNode(ts, source.sourceFile, node => {
      if (!ts.isObjectLiteralExpression(node) || node.properties.length < 2 || !inStyleContext(ts, node)) {
        return;
      }

      const rules: Record<string, unknown> = {};
      const byKey = new Map<string, TypeScript.ObjectLiteralElementLike>();
      for (const property of node.properties) {
        const key = ts.isPropertyAssignment(property) ? propertyName(ts, property.name) : undefined;
        // A spread or a computed key may hold anything — a shorthand among it — so the rule set is not read at all.
        if (key === undefined || !ts.isPropertyAssignment(property) || !isCssKey(key)) {
          return;
        }

        // Only a string is folded; any other value still counts as written, so a shorthand beside it is seen.
        rules[key] = isPlainString(ts, property.initializer) ? property.initializer.text : property.initializer;
        byKey.set(key, property);
      }

      const folds = shorthandFolds(rules);
      if (folds.length === 0) {
        return;
      }

      const replaced = new Map<TypeScript.ObjectLiteralElementLike, string>();
      const removed = new Set<TypeScript.ObjectLiteralElementLike>();
      for (const fold of folds) {
        const written = fold.replaces.flatMap(key => {
          const property = byKey.get(key);

          return property ? [{ key, property }] : [];
        });
        const [first, ...rest] = written.toSorted(
          (a, b) => a.property.getStart(source.sourceFile) - b.property.getStart(source.sourceFile)
        );
        replaced.set(first.property, `${keyText(spelled(fold.shorthand, first.key))}: ${quoted(fold.value)}`);
        rest.forEach(each => removed.add(each.property));
      }

      const said = folds.map(
        fold => `\`${fold.shorthand}: '${fold.value}'\` instead of ${fold.replaces.map(key => `\`${key}\``).join(', ')}`
      );
      const message = `Write ${said.join('; ')}: one shorthand, and the same rules once the space is written.`;
      const fix = rewriteProperties(ts, source, node, replaced, removed);
      const each = finding('longhand-css', message, placeOf(source, node));
      found.push(fix ? fixable(each, fix) : each);
    });

    return found;
  });
