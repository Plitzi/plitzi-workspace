import type { SourcePlace, SpaceSourceFile } from './types';
import type TypeScript from 'typescript';

type Ts = typeof TypeScript;

/** Every node of the file, depth first. */
export const eachNode = (ts: Ts, root: TypeScript.Node, visit: (node: TypeScript.Node) => void): void => {
  const walk = (node: TypeScript.Node): void => {
    visit(node);
    ts.forEachChild(node, walk);
  };
  walk(root);
};

/** Where a node starts, from 1. */
export const placeOf = (source: SpaceSourceFile, node: TypeScript.Node): SourcePlace => {
  const { line, character } = source.sourceFile.getLineAndCharacterOfPosition(node.getStart(source.sourceFile));

  return { file: source.file, line: line + 1, column: character + 1 };
};

/** The line a node ends on, from 1. */
export const endLineOf = (source: SpaceSourceFile, node: TypeScript.Node): number =>
  source.sourceFile.getLineAndCharacterOfPosition(node.getEnd()).line + 1;

/** A property's name as written — `mode`, `'aria-label'` — or nothing for a computed one. */
export const propertyName = (ts: Ts, name: TypeScript.PropertyName | undefined): string | undefined => {
  if (!name) {
    return undefined;
  }

  return ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) ? name.text : undefined;
};

/** The property of an object literal named `key`, when it is written as `key: value`. */
export const propertyValue = (
  ts: Ts,
  object: TypeScript.ObjectLiteralExpression,
  key: string
): TypeScript.Expression | undefined => {
  for (const property of object.properties) {
    if (ts.isPropertyAssignment(property) && propertyName(ts, property.name) === key) {
      return property.initializer;
    }
  }

  return undefined;
};

/** A string the source writes as it is: `'a'`, `"a"` or a template with nothing in it. */
export const isPlainString = (
  ts: Ts,
  node: TypeScript.Node
): node is TypeScript.StringLiteral | TypeScript.NoSubstitutionTemplateLiteral =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);

/**
 * A value written out in full — a string, a number, a boolean, `null`, or a list or an object of those — which is
 * what data is, as opposed to code that computes it.
 */
export const isLiteralValue = (ts: Ts, node: TypeScript.Expression): boolean => {
  if (
    isPlainString(ts, node) ||
    ts.isNumericLiteral(node) ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.FalseKeyword ||
    node.kind === ts.SyntaxKind.NullKeyword
  ) {
    return true;
  }

  if (ts.isPrefixUnaryExpression(node)) {
    return ts.isNumericLiteral(node.operand);
  }

  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return isLiteralValue(ts, node.expression);
  }

  if (ts.isArrayLiteralExpression(node)) {
    return node.elements.every(element => isLiteralValue(ts, element));
  }

  if (ts.isObjectLiteralExpression(node)) {
    return node.properties.every(
      property => ts.isPropertyAssignment(property) && isLiteralValue(ts, property.initializer)
    );
  }

  return false;
};

/** The names of the properties and the variables a node is written under, innermost first: `css`, `light`, `tokens`. */
export const enclosingNames = (ts: Ts, node: TypeScript.Node): string[] => {
  const names: string[] = [];
  for (let at = node.parent; !ts.isSourceFile(at); at = at.parent) {
    if (ts.isPropertyAssignment(at)) {
      const name = propertyName(ts, at.name);
      if (name !== undefined) {
        names.push(name);
      }
    } else if (ts.isVariableDeclaration(at) && ts.isIdentifier(at.name)) {
      names.push(at.name.text);
    }
  }

  return names;
};

/**
 * A literal's value — a string, a number, a boolean, `null`, or a list or an object of those — or nothing for anything
 * that computes one. What a fix reads before it rewrites a value as another spelling of the same thing.
 */
export const literalOf = (ts: Ts, node: TypeScript.Expression): { value: unknown } | undefined => {
  if (isPlainString(ts, node)) {
    return { value: node.text };
  }

  if (ts.isNumericLiteral(node)) {
    return { value: Number(node.text) };
  }

  if (
    ts.isPrefixUnaryExpression(node) &&
    node.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(node.operand)
  ) {
    return { value: -Number(node.operand.text) };
  }

  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
    return { value: node.kind === ts.SyntaxKind.TrueKeyword };
  }

  if (node.kind === ts.SyntaxKind.NullKeyword) {
    return { value: null };
  }

  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return literalOf(ts, node.expression);
  }

  if (ts.isArrayLiteralExpression(node)) {
    const values: unknown[] = [];
    for (const element of node.elements) {
      const each = literalOf(ts, element);
      if (!each) {
        return undefined;
      }

      values.push(each.value);
    }

    return { value: values };
  }

  if (ts.isObjectLiteralExpression(node)) {
    const record: Record<string, unknown> = {};
    for (const property of node.properties) {
      const key = ts.isPropertyAssignment(property) ? propertyName(ts, property.name) : undefined;
      const each =
        key !== undefined && ts.isPropertyAssignment(property) ? literalOf(ts, property.initializer) : undefined;
      if (key === undefined || !each) {
        return undefined;
      }

      record[key] = each.value;
    }

    return { value: record };
  }

  return undefined;
};

/** Whether a comment is written anywhere inside a node: a fix that rewrites the node would drop it, so it does not. */
export const hasCommentInside = (ts: Ts, source: SpaceSourceFile, node: TypeScript.Node): boolean => {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    false,
    ts.LanguageVariant.Standard,
    source.text.slice(node.getStart(source.sourceFile), node.getEnd())
  );
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
      return true;
    }
  }

  return false;
};

/** The source text of a node, as written. */
export const textOf = (source: SpaceSourceFile, node: TypeScript.Node): string =>
  source.text.slice(node.getStart(source.sourceFile), node.getEnd());

/** The keys under which rules are written: a style's, and an element's `class` list, which may end with its own. */
const STYLE_KEYS: ReadonlySet<string> = new Set([
  'css',
  'states',
  'pseudos',
  'variants',
  'ancestors',
  'conditions',
  'class'
]);

/**
 * Whether an object literal is written where a style's rules are — under `css`, `states`, `pseudos`, `variants`,
 * `ancestors`, `conditions` or an element's `class` list, inside a `styles(…)` call, or as a constant typed as CSS —
 * and nowhere else: an object of
 * data whose keys happen to be CSS properties is data, and a rule about CSS leaves it alone.
 */
export const inStyleContext = (ts: Ts, node: TypeScript.Node): boolean => {
  for (let at = node.parent; !ts.isSourceFile(at); at = at.parent) {
    if (ts.isPropertyAssignment(at)) {
      const name = propertyName(ts, at.name);
      if (name !== undefined && STYLE_KEYS.has(name)) {
        return true;
      }
    } else if (ts.isCallExpression(at) && ts.isIdentifier(at.expression) && at.expression.text === 'styles') {
      return true;
    } else if (ts.isVariableDeclaration(at)) {
      return at.type !== undefined && /\b(Css|Style)\w*\b/.test(at.type.getText());
    } else if (ts.isBlock(at) || ts.isFunctionLike(at)) {
      return false;
    }
  }

  return false;
};
