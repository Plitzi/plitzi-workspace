import ts from 'typescript';

import { FUNCTION_ASKED_KEYS, actionAccessOf } from '@plitzi/sdk-shared/actions';
import { isFunctionSize, taskParamOf } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { FUNCTIONS_ROOT } from './paths';

import type { FunctionJobManifest, FunctionTaskManifest, FunctionAskedLimits } from '@plitzi/sdk-shared';
import type { VirtualTypeScriptEnvironment } from '@typescript/vfs';

/**
 * The space's functions as their SOURCE declares them, read while they are written — what the panel lists and edits
 * before anything is saved. Static: the object literals `defineFunctions` is handed, followed through the constants and
 * the files they come from; nothing is run. What cannot be read that way (a task built by a function call) is said, not
 * guessed. Saving still asks the platform, which runs the bundle and is the one that decides.
 */

/** Where something is written: the file — as the panel names it, `lib/feed.ts` — and its place in it. */
/** Where something is written: its file, the line it starts on, and the offsets it spans there. */
export type SourcePlace = { file: string; line: number; start: number; end: number };

export type SourceTask = Pick<FunctionTaskManifest, 'namespace' | 'action' | 'title' | 'description' | 'params'> & {
  limits?: FunctionAskedLimits;
  /**
   * The params this read could not take off the code — by name, or `all` when the params themselves are built: one
   * written by a call (`json('The change')`), or in a shape no step draws. The last save has them as the platform ran
   * them; the panel lists those.
   */
  unreadParams?: string[] | 'all';
  at: SourcePlace;
};

export type SourceRoute = { key: string; at: SourcePlace };

/** A job as it is written: its name, how long it may run and who may watch it, when those are written as literals. */
export type SourceJob = FunctionJobManifest & { name: string; at: SourcePlace };

export type SourceFunctions = {
  /** `index.ts` exports `defineFunctions(…)` — without it there is nothing declared to read. */
  defined: boolean;
  tasks: SourceTask[];
  routes: SourceRoute[];
  jobs: SourceJob[];
  hosts: string[];
  /** What every task and route asks for, unless one asks for its own. */
  limits?: FunctionAskedLimits;
  /**
   * Entries that are there but cannot be read without running the code — one built by a call, a spread of one, or a
   * whole list written that way: what to look at, and where.
   */
  unreadable: { what: string; of: 'tasks' | 'routes' | 'jobs' | 'hosts'; at: SourcePlace }[];
};

const ENTRY = `${FUNCTIONS_ROOT}index.ts`;

const panelPath = (fileName: string): string =>
  fileName.startsWith(FUNCTIONS_ROOT) ? fileName.slice(FUNCTIONS_ROOT.length) : fileName;

const placeOf = (node: ts.Node): SourcePlace => {
  const source = node.getSourceFile();
  const start = node.getStart(source);

  return {
    file: panelPath(source.fileName),
    line: source.getLineAndCharacterOfPosition(start).line + 1,
    start,
    end: node.getEnd()
  };
};

/** A value as it is written, without what only wraps it: parentheses, `as`, `satisfies`, `!`. */
const unwrapped = (node: ts.Expression): ts.Expression => {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }

  return current;
};

/**
 * What a name stands for: followed to the constant it is — through an import, to the other file — and that constant's
 * value. A name it cannot follow stays the name.
 */
const resolved = (node: ts.Expression, checker: ts.TypeChecker): ts.Expression => {
  const value = unwrapped(node);
  if (!ts.isIdentifier(value)) {
    return value;
  }

  // `{ tasks }` names the constant `tasks`: its symbol where it is written is the property's, not the constant's.
  const symbol =
    ts.isShorthandPropertyAssignment(value.parent) && value.parent.name === value
      ? checker.getShorthandAssignmentValueSymbol(value.parent)
      : checker.getSymbolAtLocation(value);
  const target = symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  const declaration = target?.valueDeclaration ?? target?.declarations?.[0];
  if (declaration && ts.isVariableDeclaration(declaration) && declaration.initializer) {
    return resolved(declaration.initializer, checker);
  }

  return value;
};

/** `defineFunctions({ … })` — or the object itself, written without it — as the object. */
const definitionObject = (node: ts.Expression, checker: ts.TypeChecker): ts.ObjectLiteralExpression | undefined => {
  const value = resolved(node, checker);
  if (ts.isObjectLiteralExpression(value)) {
    return value;
  }

  const argument = ts.isCallExpression(value) ? value.arguments.at(0) : undefined;
  if (argument) {
    const object = resolved(argument, checker);

    return ts.isObjectLiteralExpression(object) ? object : undefined;
  }

  return undefined;
};

const propertyName = (property: ts.ObjectLiteralElementLike): string | undefined => {
  const { name } = property;
  if (!name) {
    return undefined;
  }

  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return name.text;
  }

  if (ts.isComputedPropertyName(name)) {
    const expression = unwrapped(name.expression);

    return ts.isStringLiteralLike(expression) ? expression.text : undefined;
  }

  return undefined;
};

/** A member's value: `name: value`, or `name` alone for the constant of that name — `undefined` for anything else. */
const propertyValue = (member: ts.ObjectLiteralElementLike): ts.Expression | undefined => {
  if (ts.isPropertyAssignment(member)) {
    return member.initializer;
  }

  return ts.isShorthandPropertyAssignment(member) ? member.name : undefined;
};

/** A property's value, by its name — `undefined` when it is not there, or not written with a value. */
const propertyOf = (object: ts.ObjectLiteralExpression, name: string): ts.Expression | undefined => {
  const property = object.properties.find(candidate => propertyName(candidate) === name);

  return property ? propertyValue(property) : undefined;
};

/** A literal as the value it writes: text, a number, a boolean, a list or an object of them — anything else nothing. */
const literalValue = (node: ts.Expression, checker: ts.TypeChecker): unknown => {
  const value = resolved(node, checker);
  if (ts.isStringLiteralLike(value)) {
    return value.text;
  }

  if (ts.isNumericLiteral(value)) {
    return Number(value.text);
  }

  if (
    ts.isPrefixUnaryExpression(value) &&
    value.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(value.operand)
  ) {
    return -Number(value.operand.text);
  }

  if (value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword) {
    return value.kind === ts.SyntaxKind.TrueKeyword;
  }

  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.map(element => literalValue(element, checker));
  }

  if (ts.isObjectLiteralExpression(value)) {
    return Object.fromEntries(
      value.properties.flatMap(property => {
        const name = propertyName(property);

        return name !== undefined && ts.isPropertyAssignment(property)
          ? [[name, literalValue(property.initializer, checker)]]
          : [];
      })
    );
  }

  return undefined;
};

const textOf = (object: ts.ObjectLiteralExpression, name: string, checker: ts.TypeChecker): string | undefined => {
  const value = propertyOf(object, name);
  const read = value ? literalValue(value, checker) : undefined;

  return typeof read === 'string' ? read : undefined;
};

/** What a task or the functions ask for: milliseconds and a size, as the platform would keep them. */
const limitsOf = (object: ts.ObjectLiteralExpression, checker: ts.TypeChecker): FunctionAskedLimits | undefined => {
  const value = propertyOf(object, 'limits');
  const read = value ? literalValue(value, checker) : undefined;
  if (!isRecord(read)) {
    return undefined;
  }

  const limits: FunctionAskedLimits = {};
  const { cpuMs, wallMs, size } = read;
  if (typeof cpuMs === 'number') {
    limits.cpuMs = cpuMs;
  }

  if (typeof wallMs === 'number') {
    limits.wallMs = wallMs;
  }

  if (isFunctionSize(size)) {
    limits.size = size;
  }

  return Object.keys(limits).length ? limits : undefined;
};

/** The elements of a list as written — a list spread into it read as its own elements. */
/**
 * An object's members as written, with the spread of another object literal (`...more`) taken in as its own members —
 * one that cannot be followed stays, for its reader to say so. `undefined` when the value is no object literal.
 */
const membersOf = (node: ts.Expression, checker: ts.TypeChecker): ts.ObjectLiteralElementLike[] | undefined => {
  const value = resolved(node, checker);
  if (!ts.isObjectLiteralExpression(value)) {
    return undefined;
  }

  return value.properties.flatMap(member =>
    ts.isSpreadAssignment(member) ? (membersOf(member.expression, checker) ?? [member]) : [member]
  );
};

/** The object `Object.values(…)` is handed, when the value is that call. */
const objectValuesArgument = (value: ts.Expression): ts.Expression | undefined => {
  if (!ts.isCallExpression(value) || value.arguments.length !== 1 || !ts.isPropertyAccessExpression(value.expression)) {
    return undefined;
  }

  const { expression: owner, name } = value.expression;

  return ts.isIdentifier(owner) && owner.text === 'Object' && name.text === 'values' ? value.arguments[0] : undefined;
};

/** What each member of an object is: its value, the constant a shorthand names, or a spread it could not follow. */
const memberValues = (members: ts.ObjectLiteralElementLike[]): ts.Expression[] | undefined => {
  const values = members.map(member => (ts.isSpreadAssignment(member) ? member.expression : propertyValue(member)));

  // A method or an accessor among them: what the list holds is whatever calling it gives.
  return values.every(value => value !== undefined) ? values : undefined;
};

/**
 * A list's elements as written: an array literal — its spreads followed — or `Object.values` of an object literal.
 * `undefined` when the list itself cannot be read without running the code: its reader says so rather than read none.
 * An element that cannot be followed (a spread of a call) stays, for the reader to say so too.
 */
const elementsOf = (node: ts.Expression, checker: ts.TypeChecker): ts.Expression[] | undefined => {
  const value = resolved(node, checker);
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.flatMap(element =>
      ts.isSpreadElement(element) ? (elementsOf(element.expression, checker) ?? [element]) : [element]
    );
  }

  const object = objectValuesArgument(value);
  const members = object ? membersOf(object, checker) : undefined;

  return members ? memberValues(members) : undefined;
};

/** The definition `index.ts` exports by default, when it exports one. */
const exportedDefinition = (program: ts.Program, checker: ts.TypeChecker): ts.ObjectLiteralExpression | undefined => {
  const entry = program.getSourceFile(ENTRY);
  const exported = entry?.statements.find((statement): statement is ts.ExportAssignment =>
    ts.isExportAssignment(statement)
  );

  return exported ? definitionObject(exported.expression, checker) : undefined;
};

const programOf = (env: VirtualTypeScriptEnvironment): { program: ts.Program; checker: ts.TypeChecker } | undefined => {
  const program = env.languageService.getProgram();

  return program ? { program, checker: program.getTypeChecker() } : undefined;
};

/** A task's params as the code writes them: each one a step can draw, and the names of those it could not read. */
const paramsOf = (
  task: ts.ObjectLiteralExpression,
  checker: ts.TypeChecker
): Pick<SourceTask, 'params' | 'unreadParams'> => {
  const node = propertyOf(task, 'params');
  const written = node ? literalValue(node, checker) : {};
  if (!isRecord(written)) {
    return { params: {}, unreadParams: 'all' };
  }

  const params: SourceTask['params'] = {};
  const unread: string[] = [];
  Object.entries(written).forEach(([name, spec]) => {
    const param = taskParamOf(spec);
    if (typeof param === 'string') {
      unread.push(name);
    } else {
      params[name] = param;
    }
  });

  return { params, ...(unread.length > 0 ? { unreadParams: unread } : {}) };
};

const NONE: SourceFunctions = { defined: false, tasks: [], routes: [], jobs: [], hosts: [], unreadable: [] };

export const describeSource = (env: VirtualTypeScriptEnvironment): SourceFunctions => {
  const found = programOf(env);
  const definition = found ? exportedDefinition(found.program, found.checker) : undefined;
  if (!found || !definition) {
    return NONE;
  }

  const { checker } = found;
  const unreadable: SourceFunctions['unreadable'] = [];
  const unreadableAs = (of: SourceFunctions['unreadable'][number]['of'], node: ts.Node) =>
    unreadable.push({ what: node.getText(), of, at: placeOf(node) });
  /** A list's or an object's members, or none — the whole of it said to be unreadable when it is there but is not one. */
  const readList = <T>(
    of: SourceFunctions['unreadable'][number]['of'],
    read: (node: ts.Expression) => T[] | undefined
  ) => {
    const node = propertyOf(definition, of);
    const members = node ? read(node) : [];
    if (node && !members) {
      unreadableAs(of, node);
    }

    return members ?? [];
  };
  const tasks = readList('tasks', node => elementsOf(node, checker)).flatMap((element): SourceTask[] => {
    const task = resolved(element, checker);
    if (!ts.isObjectLiteralExpression(task)) {
      unreadableAs('tasks', element);

      return [];
    }

    const description = textOf(task, 'description', checker);
    const limits = limitsOf(task, checker);

    return [
      {
        namespace: textOf(task, 'namespace', checker) ?? '',
        action: textOf(task, 'action', checker) ?? '',
        title: textOf(task, 'title', checker) ?? '',
        ...(description ? { description } : {}),
        ...paramsOf(task, checker),
        ...(limits ? { limits } : {}),
        at: placeOf(task)
      }
    ];
  });
  const routes = readList('routes', node => membersOf(node, checker)).flatMap((property): SourceRoute[] => {
    const key = propertyName(property);
    if (key === undefined) {
      unreadableAs('routes', property);

      return [];
    }

    return [{ key, at: placeOf(property) }];
  });
  const jobs = readList('jobs', node => membersOf(node, checker)).flatMap((property): SourceJob[] => {
    const name = propertyName(property);
    const value = propertyValue(property);
    const spec = value ? resolved(value, checker) : undefined;
    if (name === undefined || !spec || !ts.isObjectLiteralExpression(spec)) {
      unreadableAs('jobs', property);

      return [];
    }

    const maxSeconds = literalValue(propertyOf(spec, 'maxSeconds') ?? ts.factory.createNull(), checker);
    const watchNode = propertyOf(spec, 'watch');
    const watch = watchNode ? actionAccessOf(literalValue(watchNode, checker)) : undefined;

    return [
      {
        name,
        ...(typeof maxSeconds === 'number' ? { maxSeconds } : {}),
        ...(watch ? { watch } : {}),
        at: placeOf(property)
      }
    ];
  });
  const allow = propertyOf(definition, 'allow');
  const allowed = allow ? literalValue(allow, checker) : undefined;
  const listed = isRecord(allowed) ? allowed.hosts : undefined;
  const hosts = Array.isArray(listed) ? listed.filter((host): host is string => typeof host === 'string') : [];
  // A host the code works out (`new URL(BACKEND).hostname`) is one it reaches all the same: never read as none.
  const hostsRead =
    !allow ||
    (isRecord(allowed) &&
      (!Object.hasOwn(allowed, 'hosts') || (Array.isArray(listed) && hosts.length === listed.length)));
  if (allow && !hostsRead) {
    unreadableAs('hosts', allow);
  }
  const limits = limitsOf(definition, checker);

  return { defined: true, tasks, routes, jobs, hosts, ...(limits ? { limits } : {}), unreadable };
};

/** A file of the space's, written again: what a panel puts back in its files. */
export type SourceEdit = { file: string; code: string };

/** The indentation the line `position` is on. */
const indentAt = (text: string, position: number): string => {
  const lineStart = text.lastIndexOf('\n', position - 1) + 1;

  return /^[ \t]*/.exec(text.slice(lineStart))?.[0] ?? '';
};

const objectAt = (env: VirtualTypeScriptEnvironment, place: SourcePlace): ts.ObjectLiteralExpression | undefined => {
  const source = env.getSourceFile(`${FUNCTIONS_ROOT}${place.file}`);
  let found: ts.ObjectLiteralExpression | undefined;
  const visit = (node: ts.Node): void => {
    if (found) {
      return;
    }

    if (ts.isObjectLiteralExpression(node) && node.getStart(source) === place.start) {
      found = node;

      return;
    }

    ts.forEachChild(node, visit);
  };
  if (source) {
    visit(source);
  }

  return found;
};

const limitsText = (limits: FunctionAskedLimits): string =>
  `{ ${FUNCTION_ASKED_KEYS.flatMap(key => {
    const value = limits[key];

    return value === undefined ? [] : [`${key}: ${typeof value === 'number' ? String(value) : `'${value}'`}`];
  }).join(', ')} }`;

/**
 * The task written at `place`, asking for `limits` — written into its own `limits`, or that taken out when it asks for
 * nothing. Its other properties, comments and formatting are left as they are: the edit is the one property.
 */
export const withTaskLimits = (
  env: VirtualTypeScriptEnvironment,
  place: SourcePlace,
  limits: FunctionAskedLimits
): SourceEdit | undefined => {
  const task = objectAt(env, place);
  if (!task) {
    return undefined;
  }

  const source = task.getSourceFile();
  const text = source.getFullText();
  const asksFor = FUNCTION_ASKED_KEYS.some(key => limits[key] !== undefined);
  const existing = task.properties.find(property => propertyName(property) === 'limits');
  if (existing) {
    if (asksFor && ts.isPropertyAssignment(existing)) {
      const value = existing.initializer;

      return {
        file: place.file,
        code: `${text.slice(0, value.getStart(source))}${limitsText(limits)}${text.slice(value.getEnd())}`
      };
    }

    // Asking for nothing: the property goes, its line and its comma with it.
    const from = text.lastIndexOf('\n', existing.getStart(source) - 1);
    const after = text.slice(existing.getEnd()).match(/^\s*,/)?.[0].length ?? 0;

    return { file: place.file, code: `${text.slice(0, from)}${text.slice(existing.getEnd() + after)}` };
  }

  if (!asksFor) {
    return { file: place.file, code: text };
  }

  // A new property, on a line of its own before `run` — where it reads as a setting of what follows — or after the last.
  const run = task.properties.find(property => propertyName(property) === 'run');
  if (run) {
    const at = run.getStart(source);

    return {
      file: place.file,
      code: `${text.slice(0, at)}limits: ${limitsText(limits)},\n${indentAt(text, at)}${text.slice(at)}`
    };
  }

  const last = task.properties.at(-1);
  if (!last) {
    const at = task.getStart(source) + 1;

    return { file: place.file, code: `${text.slice(0, at)} limits: ${limitsText(limits)} ${text.slice(at)}` };
  }

  const end = last.getEnd();
  const comma = text.slice(end).match(/^\s*,/)?.[0].length ?? 0;

  return {
    file: place.file,
    code: `${text.slice(0, end + comma)}${comma ? '' : ','}\n${indentAt(text, last.getStart(source))}limits: ${limitsText(limits)}${text.slice(end + comma)}`
  };
};

/** A new task, as `New task` writes it: what it is called, and a `run` that answers with something to see. */
export type NewTask = { namespace: string; action: string; title: string };

/** The quote the file writes its strings with — single unless it writes more double ones — so what is added reads alike. */
const quoteOf = (text: string): string =>
  (text.match(/"/g) ?? []).length > (text.match(/'/g) ?? []).length ? '"' : '\u0027';

const stringIn = (value: string, quote: string): string =>
  `${quote}${value.replaceAll('\\', '\\\\').replaceAll(quote, `\\${quote}`)}${quote}`;

const taskText = ({ namespace, action, title }: NewTask, indent: string, quote: string): string => {
  const inner = `${indent}  `;

  return [
    '{',
    `${inner}namespace: ${stringIn(namespace, quote)},`,
    `${inner}action: ${stringIn(action, quote)},`,
    `${inner}title: ${stringIn(title, quote)},`,
    `${inner}params: {},`,
    `${inner}run: async (params, ctx) => {`,
    `${inner}  ctx.log(${stringIn(`${namespace}.${action}`, quote)}, params);`,
    '',
    `${inner}  return { ok: true };`,
    `${inner}}`,
    `${indent}}`
  ].join('\n');
};

const lineAt = (source: ts.SourceFile, position: number): number => source.getLineAndCharacterOfPosition(position).line;

/**
 * `index.ts` with a new task at the end of the list `defineFunctions` is handed — a list started for it when there is
 * none. What it adds is answered too, so the panel can open it where it was written.
 */
export const withNewTask = (env: VirtualTypeScriptEnvironment, task: NewTask): SourceEdit | undefined => {
  const found = programOf(env);
  const definition = found ? exportedDefinition(found.program, found.checker) : undefined;
  const source = env.getSourceFile(ENTRY);
  if (!definition || !source || definition.getSourceFile() !== source) {
    return undefined;
  }

  const text = source.getFullText();
  const tasks = propertyOf(definition, 'tasks');
  const list = tasks ? unwrapped(tasks) : undefined;
  const quote = quoteOf(text);
  if (list && ts.isArrayLiteralExpression(list)) {
    const start = list.getStart(source);
    const listIndent = indentAt(text, start);
    const first = list.elements.at(0);
    const last = list.elements.at(-1);
    // Empty, or written on the line it opens — `[feedTask, detailTask]` — the list is written again one task a line.
    if (!first || !last || lineAt(source, first.getStart(source)) === lineAt(source, start)) {
      const itemIndent = `${listIndent}  `;
      const items = [...list.elements.map(element => element.getText(source)), taskText(task, itemIndent, quote)];

      return {
        file: 'index.ts',
        code: `${text.slice(0, start)}[\n${items.map(item => `${itemIndent}${item}`).join(',\n')}\n${listIndent}]${text.slice(list.getEnd())}`
      };
    }

    const itemIndent = indentAt(text, last.getStart(source));
    const end = last.getEnd();

    return {
      file: 'index.ts',
      code: `${text.slice(0, end)},\n${itemIndent}${taskText(task, itemIndent, quote)}${text.slice(end)}`
    };
  }

  // No list yet: one, as the definition's first property.
  const first = definition.properties.at(0);
  const at = first ? first.getStart(source) : definition.getStart(source) + 1;
  const indent = first ? indentAt(text, at) : `${indentAt(text, definition.getStart(source))}  `;

  return {
    file: 'index.ts',
    code: `${text.slice(0, at)}${first ? '' : '\n' + indent}tasks: [\n${indent}  ${taskText(task, `${indent}  `, quote)}\n${indent}]${first ? `,\n${indent}` : '\n'}${text.slice(at)}`
  };
};
