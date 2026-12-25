import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

/**
 * Functions written twice: the same code but for its types and for the names its author gave — its own, its parameters',
 * its variables' — told when the second is written, not when the two have drifted apart (`yarn check:copies`).
 *
 *   node copies.mjs <folder…> --table <copies.json>
 *
 * A folder may end one level in `*` (`packages/*\/src`). The table holds the copies that stay and why each does; one it
 * names that is gone fails too, so the table says what is. Shipped with the package for every repository of Plitzi's:
 * run outside this one, it also tells what is written again of what this package has (`dist/functions.json`, made as it
 * is built).
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = path.join(HERE, 'dist', 'functions.json');

/** Below this a function is a phrase of the language — `value => value ?? ''` — and two of them are no copy. */
const MIN_TOKENS = 50;

const SKIP = new Set(['node_modules', 'dist', '.turbo', 'coverage', 'tests', 'testing', '__mocks__', 'generated']);
const SOURCE = /\.(m?ts|tsx)$/;
const NOT_SHIPPED = /\.(test|spec|stories|bench)\.[cm]?tsx?$|\.d\.[cm]?ts$/;

export const filesOf = dir =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (SKIP.has(entry.name)) {
      return [];
    }

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return filesOf(full);
    }

    return SOURCE.test(entry.name) && !NOT_SHIPPED.test(entry.name) ? [full] : [];
  });

const isFunction = node =>
  (ts.isArrowFunction(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isFunctionExpression(node)) &&
  node.body !== undefined;

/** A name the function's author did not choose freely: what it reads of a value, and what it calls its answer's parts. */
const isMember = node => {
  const { parent } = node;

  return (
    (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
    (ts.isPropertyAssignment(parent) && parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node) ||
    ts.isShorthandPropertyAssignment(parent) ||
    ts.isJsxAttribute(parent) ||
    ts.isJsxOpeningLikeElement(parent) ||
    ts.isJsxClosingElement(parent)
  );
};

/** The names a function declares, at any depth: every other one is something of the module's, and says which. */
const declaredIn = node => {
  const names = new Set();
  const visit = child => {
    if (
      (ts.isParameter(child) || ts.isVariableDeclaration(child) || ts.isBindingElement(child) || isFunction(child)) &&
      child.name &&
      ts.isIdentifier(child.name)
    ) {
      names.add(child.name.text);
    }

    ts.forEachChild(child, visit);
  };
  visit(node);

  return names;
};

const tokensOf = (node, source) => {
  const own = declaredIn(node);
  const renamed = new Map();
  const tokens = [];
  const visit = child => {
    if (
      ts.isTypeNode(child) ||
      ts.isTypeParameterDeclaration(child) ||
      (child.kind >= ts.SyntaxKind.FirstJSDocNode && child.kind <= ts.SyntaxKind.LastJSDocNode)
    ) {
      return;
    }

    const children = child.getChildren(source);
    if (children.length > 0) {
      children.forEach(visit);

      return;
    }

    const text = child.getText(source);
    if (text.trim() === '' || text === ':' || text === ';') {
      return;
    }

    if (!ts.isIdentifier(child) || isMember(child) || !own.has(text)) {
      tokens.push(text);

      return;
    }

    if (!renamed.has(text)) {
      renamed.set(text, `$${String(renamed.size)}`);
    }

    tokens.push(renamed.get(text));
  };
  visit(node);

  return tokens;
};

const nameOf = (node, source) => {
  if (node.name) {
    return node.name.getText(source);
  }

  let { parent } = node;
  while (parent && (ts.isCallExpression(parent) || ts.isAsExpression(parent) || ts.isParenthesizedExpression(parent))) {
    ({ parent } = parent);
  }

  return parent && (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent))
    ? parent.name.getText(source)
    : '(unnamed)';
};

/** Every function of a file long enough to be a copy: its name, its line, the hash of what it does and of those around it. */
export const functionsOf = (text, fileName) => {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
  const found = [];
  const visit = (node, within) => {
    const tokens = isFunction(node) ? tokensOf(node, source) : [];
    if (tokens.length < MIN_TOKENS) {
      ts.forEachChild(node, child => visit(child, within));

      return;
    }

    const hash = createHash('sha1').update(tokens.join('\u0000')).digest('hex').slice(0, 16);
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    found.push({ name: nameOf(node, source), line, hash, within });
    ts.forEachChild(node, child => visit(child, [...within, hash]));
  };
  visit(source, []);

  return found;
};

/** `packages/*\/src` as the folders it stands for; one written whole, as it is. */
const foldersOf = (root, pattern) => {
  const [before, after] = pattern.split('/*/');
  if (after === undefined) {
    return [pattern];
  }

  return fs
    .readdirSync(path.join(root, before))
    .sort()
    .map(name => `${before}/${name}/${after}`)
    .filter(folder => fs.existsSync(path.join(root, folder)));
};

/** Every function of the folders, each with the file it is in. */
export const functionsIn = (root, patterns) =>
  patterns
    .flatMap(pattern => foldersOf(root, pattern))
    .flatMap(folder => filesOf(path.join(root, folder)))
    .flatMap(file => {
      const at = path.relative(root, file).split(path.sep).join('/');

      return functionsOf(fs.readFileSync(file, 'utf8'), file).map(each => ({ ...each, file: at }));
    });

/**
 * The functions written more than once, each with every place it is in — those of `known` told by the package's name.
 * One inside another that is a copy as well goes without saying: the outer one says it.
 */
export const copiesOf = (functions, known = {}) => {
  const byHash = Map.groupBy(functions, each => each.hash);
  const isCopy = hash => (byHash.get(hash)?.length ?? 0) > 1 || Object.hasOwn(known, hash);

  return [...byHash.entries()]
    .filter(([hash, places]) => isCopy(hash) && !places.every(each => each.within.some(isCopy)))
    .map(([hash, places]) => [
      ...(Object.hasOwn(known, hash) ? [{ file: '@plitzi/sdk-shared', name: known[hash] }] : []),
      ...places
    ]);
};

const saidOf = ({ file, name }) => `${file} ${name}`;

const keyOf = places =>
  places
    .map(place => (typeof place === 'string' ? place : saidOf(place)))
    .sort()
    .join('\n');

/** What is wrong between the copies there are and the table of those that stay. */
export const copyProblems = (copies, table) => {
  const kept = new Set(table.map(({ copies: places }) => keyOf(places)));
  const found = new Set(copies.map(keyOf));

  return [
    ...table
      .filter(({ why }) => typeof why !== 'string' || why.trim() === '')
      .map(({ copies: places }) => `kept with no reason: ${places.join(' and ')} — say why it stays`),
    ...copies
      .filter(places => !kept.has(keyOf(places)))
      .map(
        places =>
          `written ${String(places.length)} times: ${places
            .map(({ file, line, name }) => `${name} (${line === undefined ? file : `${file}:${String(line)}`})`)
            .join(
              ', '
            )} — keep one and import it, or add them to the table with why they stay: ${JSON.stringify(places.map(saidOf))}`
      ),
    ...table
      .filter(({ copies: places }) => !found.has(keyOf(places)))
      .map(({ copies: places }) => `no longer a copy: ${places.join(' and ')} — take it out of the table`)
  ];
};

/** What this package has, by what it does: `dist/functions.json`, for a repository that installs it. */
export const writeFunctions = () => {
  const functions = functionsIn(HERE, ['src']).map(({ hash, name, file }) => [hash, `${name} (${file})`]);
  fs.writeFileSync(FUNCTIONS, `${JSON.stringify(Object.fromEntries(functions))}\n`);
};

/** Whether the repository checked is the one this package is written in, whose functions are read with the rest. */
const isAtHome = root => {
  const at = path.relative(fs.realpathSync(root), fs.realpathSync(HERE));

  return !at.startsWith('..') && !at.split(path.sep).includes('node_modules');
};

const main = args => {
  const tableAt = args.indexOf('--table');
  const table = tableAt === -1 ? undefined : args[tableAt + 1];
  const folders = args.filter((arg, index) => tableAt === -1 || (index !== tableAt && index !== tableAt + 1));
  if (!table || folders.length === 0) {
    throw new Error(
      'Name the folders to read and the table of the copies that stay: copies.mjs src --table copies.json'
    );
  }

  const root = process.cwd();
  if (!isAtHome(root) && !fs.existsSync(FUNCTIONS)) {
    throw new Error(`${FUNCTIONS} is not there: @plitzi/sdk-shared is installed without it, or not built`);
  }

  const functions = functionsIn(root, folders);
  const known = isAtHome(root) ? {} : JSON.parse(fs.readFileSync(FUNCTIONS, 'utf8'));
  const problems = copyProblems(copiesOf(functions, known), JSON.parse(fs.readFileSync(table, 'utf8')));
  if (problems.length > 0) {
    console.error(`Functions written twice:\n${problems.map(line => `- ${line}`).join('\n')}`);
    process.exit(1);
  }

  console.log(`${String(functions.length)} functions read, none written twice but those ${table} says.`);
};

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
