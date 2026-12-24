import { isTruthy, order, valueIn, resolveCollection, resolveObjectEntries } from './helpers';
import { ARROW_PARAMS, filters, isRawMarker, unwrapRaw } from '../filters/filters';
import { filterEnvOf } from '../filters/types';
import { serializeValue } from '../processTwig/helpers';

import type { ASTNode, Expression, FilterCall, IfNode, ForNode, SetNode, ApplyNode, VariableNode } from '../AST';
import type { ArrowCallback } from '../filters/filters';
import type { FilterEnv } from '../filters/types';

/** The Twig tests `is` understands. Anything else on the right of `is` is a value to compare with, as before. */
const TESTS: Record<string, ((value: unknown) => boolean) | undefined> = {
  defined: value => value !== undefined,
  null: value => value === null || value === undefined,
  none: value => value === null || value === undefined,
  empty: value =>
    value === undefined ||
    value === null ||
    value === '' ||
    value === false ||
    (Array.isArray(value) && value.length === 0) ||
    (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0),
  iterable: value => Array.isArray(value) || (typeof value === 'object' && value !== null),
  even: value => typeof value === 'number' && value % 2 === 0,
  odd: value => typeof value === 'number' && Math.abs(value % 2) === 1
};

/**
 * Whether a token kept under `keepEmptyTokens` is still waiting for a value, rather than one that answered empty.
 *
 * Kept tokens are for a later pass that knows more — `{{ redirect }}` in an attribute resolved before the query is
 * read. A name with nothing behind it is that case, filtered or not (`{{ redirect|url_encode }}`). An expression the author wrote to come out empty is not:
 * `{{ active ? 'on' : '' }}` said "nothing" on purpose, and handing back its own text made every such branch a
 * non-empty string — a variant named after the template, a condition that read as true.
 */
const readsOneName = (expression: Expression): boolean =>
  expression.type === 'path' || (expression.type === 'filter' && readsOneName(expression.subject));

const isUnresolved = (expression: Expression, value: unknown): boolean =>
  value === undefined || value === null || (value === '' && readsOneName(expression));

const isUnset = (value: unknown): boolean => value === null || value === undefined;

/** `==`: the same value, or the same text. A value nobody set is null, as `is null` reads it: `record.title == null`. */
const sameValue = (left: unknown, right: unknown): boolean =>
  left === right || (isUnset(left) && isUnset(right)) || String(left) === String(right);

/** The source an expression reads, when it reads one name: `props` in `{{ props.title|upper }}`. */
const rootOf = (expression: Expression): string | undefined => {
  if (expression.type === 'path') {
    return expression.segments[0];
  }

  return expression.type === 'filter' ? rootOf(expression.subject) : undefined;
};

/**
 * Which empty tokens a render hands back as their own text, for a later pass that knows more: none, every one, or
 * every one but those reading a SETTLED source — one whose value is final when the render runs, so that nothing later
 * will fill it in. A component's `props` is one: every declared prop is in it, and an empty one is an answer.
 */
export type KeepEmptyTokens = boolean | { settled: ReadonlySet<string> };

/**
 * The test a right-hand side names, if it is one word: `defined`, `empty`… — and `null`/`none`, which are literals
 * everywhere else but, after `is`, the test (true for a value that was never set as much as for `null`).
 */
const testNameOf = (expression: Expression): string | undefined => {
  if (expression.type === 'path' && expression.segments.length === 1) {
    return expression.segments[0];
  }

  return expression.type === 'literal' && expression.value === null ? 'null' : undefined;
};

export type EvalResult = {
  readonly output: string;
  readonly variables: Record<string, unknown>;
  readonly hasSet: boolean;
};

// Shared empty argument list for no-arg filters (`| upper`, `| trim`, …) — avoids a per-call allocation.
const NO_ARGS: readonly unknown[] = [];

/**
 * Renders `nodes` against `context`.
 *
 * `jsonStrings` is for a template the author wrote as a JSON document — `{ "city": "{{ values.city }}" }`: a value
 * printed inside one of its string literals is escaped for it, so a city typed with a quote or on two lines is still
 * that document, not text the reader has to give up on. A value printed anywhere else is printed as always: it IS the
 * JSON value there (`"seen": {{ count }}`).
 */
export const evaluate = (
  nodes: readonly ASTNode[],
  context: Record<string, unknown>,
  keepEmptyTokens: KeepEmptyTokens = false,
  jsonStrings = false
): EvalResult => {
  const ctx = new Evaluator(context, keepEmptyTokens, jsonStrings);
  const output = ctx.evalNodes(nodes);
  return { output, variables: ctx.variables, hasSet: ctx.hasSet };
};

/** One expression's value, as it is — not rendered to text. What `processTwigValue` answers a `{{ expr }}` with. */
export const evaluateExpression = (expression: Expression, context: Record<string, unknown>): unknown =>
  new Evaluator(context).evalExpression(expression);

// Loop metadata exposed as `{{ loop.* }}`. Each `{% for %}` gets its own instance, so a nested loop never
// corrupts the enclosing loop's counters.
type LoopState = {
  index: number;
  index0: number;
  first: boolean;
  last: boolean;
  length: number;
  revindex: number;
};

class Evaluator {
  readonly variables: Record<string, unknown>;
  private readonly keepEmptyTokens: KeepEmptyTokens;
  private readonly jsonStrings: boolean;
  /** Under `jsonStrings`: whether the text written so far has left a JSON string literal open, and a `\` pending in it. */
  private inString = false;
  private escaping = false;
  private breakFlag = false;
  private continueFlag = false;
  /** The instant the render happens at, read once — on the first filter that asks — so every one of it agrees. */
  private env: FilterEnv | undefined;
  hasSet = false;

  constructor(context: Record<string, unknown>, keepEmptyTokens: KeepEmptyTokens = false, jsonStrings = false) {
    // Shallow own-property copy for scratch (loop/`set` vars). A plain object keeps every variable read as a
    // fast monomorphic own-property access — measurably faster than an `Object.create(context)` prototype
    // chain for the common small-context template, which more than pays for the one-time copy.
    this.variables = { ...context };
    this.keepEmptyTokens = keepEmptyTokens;
    this.jsonStrings = jsonStrings;
  }

  private keeps(expression: Expression): boolean {
    if (typeof this.keepEmptyTokens === 'boolean') {
      return this.keepEmptyTokens;
    }

    const root = rootOf(expression);

    return root === undefined || !this.keepEmptyTokens.settled.has(root);
  }

  evalNodes(nodes: readonly ASTNode[]): string {
    const len = nodes.length;
    if (len === 0) {
      return '';
    }
    if (len === 1) {
      return this.evalNode(nodes[0]);
    }

    // Build into an array only for larger bodies; small ones concatenate directly to skip the allocation.
    let output = '';
    for (let i = 0; i < len; i++) {
      output += this.evalNode(nodes[i]);
      if (this.breakFlag || this.continueFlag) {
        break;
      }
    }

    return output;
  }

  private evalNode(node: ASTNode): string {
    switch (node.type) {
      case 'text':
        if (this.jsonStrings) {
          this.followQuotes(node.value);
        }

        return node.value;
      case 'variable':
        return this.jsonStrings && this.inString
          ? JSON.stringify(this.evalVariable(node)).slice(1, -1)
          : this.evalVariable(node);
      case 'if':
        return this.evalIf(node);
      case 'for':
        return this.evalFor(node);
      case 'set':
        return this.evalSet(node);
      case 'apply':
        return this.evalApply(node);
      case 'break':
        this.breakFlag = true;
        return '';
      case 'continue':
        this.continueFlag = true;
        return '';
    }
  }

  private evalVariable(node: VariableNode): string {
    const value = this.evalExpression(node.expression);

    if (this.keeps(node.expression) && isUnresolved(node.expression, value)) {
      return node.source;
    }

    if (isRawMarker(value)) {
      return String(unwrapRaw(value));
    }

    // Functions (arrow callbacks) render as empty string when used standalone.
    if (typeof value === 'function') {
      return '';
    }

    // Primitives: fast path (most common).
    if (value !== null && value !== undefined && typeof value !== 'object') {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string -- never an object here: a primitive's own text
      return String(value);
    }

    if (node.raw) {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string -- raw prints the value as its text, an object included, as Twig does
      return value === null || value === undefined ? '' : String(value);
    }

    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value);
    }

    return '';
  }

  /** The author's own text, read for where its JSON string literals open and close — their `\"` stays inside. */
  private followQuotes(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (this.escaping) {
        this.escaping = false;
      } else if (this.inString && char === '\\') {
        this.escaping = true;
      } else if (char === '"') {
        this.inString = !this.inString;
      }
    }
  }

  private evalIf(node: IfNode): string {
    if (isTruthy(this.evalExpression(node.condition))) {
      return this.evalNodes(node.body);
    }

    for (const elif of node.elseifClauses) {
      if (isTruthy(this.evalExpression(elif.condition))) {
        return this.evalNodes(elif.body);
      }
    }

    return node.elseBody ? this.evalNodes(node.elseBody) : '';
  }

  private evalFor(node: ForNode): string {
    const collection = this.evalExpression(node.collection);

    // keepEmptyTokens: an unresolved collection (undefined binding) keeps the whole block verbatim for a later
    // pass — the same contract as an unresolved `{{ token }}`. An empty array/object is a resolved value and
    // still renders nothing (or the else body), so only `undefined` triggers preservation.
    if (node.source !== undefined && collection === undefined && this.keeps(node.collection)) {
      return node.source;
    }

    // Normalise both iteration shapes to parallel arrays: `values` always, `keys` only for `for k, v in obj`.
    let values: unknown[];
    let keys: unknown[] | null = null;
    if (node.keyVar !== null) {
      const entries = resolveObjectEntries(collection);
      if (!entries || entries.length === 0) {
        return node.elseBody ? this.evalNodes(node.elseBody) : '';
      }

      const length = entries.length;
      keys = new Array<unknown>(length);
      values = new Array<unknown>(length);
      for (let i = 0; i < length; i++) {
        keys[i] = entries[i][0];
        values[i] = entries[i][1];
      }
    } else {
      const items = resolveCollection(collection);
      if (!items || items.length === 0) {
        return node.elseBody ? this.evalNodes(node.elseBody) : '';
      }
      values = items;
    }

    return this.runLoop(node, values, keys);
  }

  // Runs a loop body once per element, exposing `{{ loop.* }}` and honouring {% break %} / {% continue %}. Each
  // loop owns its `loop` state, so a nested loop never corrupts the enclosing loop's counters.
  private runLoop(node: ForNode, values: readonly unknown[], keys: readonly unknown[] | null): string {
    const { valueVar, keyVar, body } = node;
    const length = values.length;
    const parentLoop = this.variables['loop'];
    const loop: LoopState = { index: 0, index0: 0, first: false, last: false, length, revindex: 0 };
    this.variables['loop'] = loop;

    let output = '';
    for (let i = 0; i < length; i++) {
      loop.index = i + 1;
      loop.index0 = i;
      loop.first = i === 0;
      loop.last = i === length - 1;
      loop.revindex = length - i;
      if (keys !== null && keyVar !== null) {
        this.variables[keyVar] = keys[i];
      }
      this.variables[valueVar] = values[i];

      output += this.evalNodes(body);
      if (this.breakFlag) {
        this.breakFlag = false;
        break;
      }
      if (this.continueFlag) {
        this.continueFlag = false;
      }
    }

    if (parentLoop !== undefined) {
      this.variables['loop'] = parentLoop;
    } else {
      delete this.variables['loop'];
    }

    return output;
  }

  private evalSet(node: SetNode): string {
    this.hasSet = true;
    this.variables[node.name] = Array.isArray(node.value)
      ? this.evalNodes(node.value)
      : this.evalExpression(node.value);

    return '';
  }

  private evalApply(node: ApplyNode): string {
    const value = this.applyFilters(this.evalNodes(node.body), node.filters);

    if (isRawMarker(value)) {
      return String(unwrapRaw(value));
    }
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value);
    }
    if (value === null || value === undefined) {
      return '';
    }

    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- Twig prints any value as JavaScript's String does, an object included
    return String(value);
  }

  private applyFilters(initial: unknown, calls: readonly FilterCall[]): unknown {
    let value = initial;
    for (const call of calls) {
      const fn = filters[call.name];
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a filter named in a template may not exist: the Record's index type says it always does
      if (fn !== undefined) {
        this.env ??= filterEnvOf(this.variables);
        value = fn(value, call.args.length === 0 ? NO_ARGS : this.evalArgs(call.args), this.env);
      }
    }

    return value;
  }

  private evalArgs(exprs: readonly Expression[]): unknown[] {
    const len = exprs.length;
    const args = new Array<unknown>(len);
    for (let i = 0; i < len; i++) {
      args[i] = this.evalExpression(exprs[i]);
    }

    return args;
  }

  evalExpression(expr: Expression): unknown {
    switch (expr.type) {
      case 'literal':
        return expr.value;
      case 'array': {
        const elems = expr.elements;
        const arr = new Array<unknown>(elems.length);
        for (let i = 0; i < elems.length; i++) {
          arr[i] = this.evalExpression(elems[i]);
        }

        return arr;
      }
      case 'object': {
        const obj: Record<string, unknown> = {};
        for (const entry of expr.entries) {
          const rawKey = this.evalExpression(entry.key);
          const key =
            typeof rawKey === 'string'
              ? rawKey
              : typeof rawKey === 'number' || typeof rawKey === 'boolean'
                ? String(rawKey)
                : '';
          obj[key] = this.evalExpression(entry.value);
        }

        return obj;
      }
      case 'range':
        return this.evalRange(expr.start, expr.end);
      case 'path':
        return this.resolvePath(expr.segments);
      case 'index':
        return this.resolveIndex(expr.object, expr.index);
      case 'function':
        return this.evalFunction(expr.name, expr.args);
      case 'filter':
        return this.applyFilters(this.evalExpression(expr.subject), expr.filters);
      case 'concat': {
        const parts = expr.parts;
        const len = parts.length;
        let out = '';
        for (let i = 0; i < len; i++) {
          const v = this.evalExpression(parts[i]);
          // eslint-disable-next-line @typescript-eslint/no-base-to-string -- `~` joins its parts as text, objects included, as Twig does
          out += v === null || v === undefined ? '' : String(v);
        }

        return out;
      }
      case 'unary':
        if (expr.operator === '-') {
          return -Number(this.evalExpression(expr.operand));
        }

        return !isTruthy(this.evalExpression(expr.operand));
      case 'binary':
        return this.evalBinary(expr.operator, expr.left, expr.right);
      case 'default': {
        const val = this.evalExpression(expr.value);
        return val === undefined || val === null ? this.evalExpression(expr.defaultExpr) : val;
      }
      case 'ternary': {
        const condition = this.evalExpression(expr.condition);
        if (!isTruthy(condition)) {
          return this.evalExpression(expr.falseExpr);
        }

        return expr.trueExpr ? this.evalExpression(expr.trueExpr) : condition;
      }
      case 'arrow':
        return this.createArrowFunction(expr.params, expr.body);
    }
  }

  // Creates a callable JavaScript function from an arrow function AST node.
  // The function captures the current variable scope and evaluates the body expression
  // with the arrow parameters bound to the provided arguments.
  private createArrowFunction(params: readonly string[], body: Expression): ArrowCallback {
    // Snapshot the scope at creation time so a closure stored (e.g. via `{% set %}`) and invoked later still
    // sees the variables it was defined with, not whatever the enclosing evaluator holds by then.
    const capturedVariables = { ...this.variables };
    const keepEmptyTokens = this.keepEmptyTokens;

    const callback: ArrowCallback = (...args: unknown[]) => {
      // The child evaluator copies capturedVariables in its constructor, giving the body an isolated scope;
      // binding the parameters onto it therefore never leaks back into the captured outer scope.
      const evaluator = new Evaluator(capturedVariables, keepEmptyTokens);
      for (let i = 0; i < params.length; i++) {
        evaluator.variables[params[i]] = args[i];
      }

      return evaluator.evalExpression(body);
    };
    callback[ARROW_PARAMS] = params.length;

    return callback;
  }

  private resolvePath(segments: readonly string[]): unknown {
    const len = segments.length;
    if (len === 0) {
      return undefined;
    }

    let current: unknown = this.variables[segments[0]];
    for (let i = 1; i < len; i++) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = (current as Record<string, unknown>)[segments[i]];
    }

    return current;
  }

  /**
   * One member access whose key is only known now: `items[i]`, `record[field]`.
   *
   * The key is coerced to a string because that is what reading a member does anyway — `array['0']` and `array[0]`
   * are the same element — so a numeric index and a computed field name take one path rather than two.
   */
  private resolveIndex(objectExpr: Expression, indexExpr: Expression): unknown {
    const target = this.evalExpression(objectExpr);
    if (target === null || target === undefined) {
      return undefined;
    }

    const key = this.evalExpression(indexExpr);
    if (key === null || key === undefined) {
      return undefined;
    }

    // eslint-disable-next-line @typescript-eslint/no-base-to-string -- a member's key is read as text, as JavaScript indexes an object
    return (target as Record<string, unknown>)[String(key)];
  }

  private evalRange(startExpr: Expression, endExpr: Expression): number[] {
    const start = Number(this.evalExpression(startExpr));
    const end = Number(this.evalExpression(endExpr));
    const ascending = start <= end;
    const len = (ascending ? end - start : start - end) + 1;
    const result = new Array<number>(len);
    for (let i = 0; i < len; i++) {
      result[i] = ascending ? start + i : start - i;
    }

    return result;
  }

  private evalFunction(name: string, args: readonly Expression[]): unknown {
    const resolved = this.evalArgs(args);

    switch (name) {
      case 'cycle': {
        const values = resolved[0];
        const index = resolved[1];
        if (Array.isArray(values) && typeof index === 'number') {
          return values[index % values.length];
        }

        return '';
      }
      case 'max':
        return this.minMax(resolved, Math.max);
      case 'min':
        return this.minMax(resolved, Math.min);
      case 'range':
        return this.rangeFunction(resolved);
      default:
        return '';
    }
  }

  private minMax(args: readonly unknown[], pick: (...n: number[]) => number): number | undefined {
    if (args.length === 0) {
      return undefined;
    }

    const nums = args.length === 1 && Array.isArray(args[0]) ? (args[0] as number[]) : (args as number[]);
    return pick(...nums);
  }

  private rangeFunction(args: readonly unknown[]): number[] {
    if (args.length === 0) {
      return [];
    }

    if (args.length === 1) {
      const end = Number(args[0]);
      const result = new Array<number>(end + 1);
      for (let i = 0; i <= end; i++) {
        result[i] = i;
      }

      return result;
    }

    const start = Number(args[0]);
    const end = Number(args[1]);
    const step = args.length > 2 ? Number(args[2]) : start <= end ? 1 : -1;
    if (step === 0) {
      return [];
    }

    const len = Math.floor((step > 0 ? end - start : start - end) / Math.abs(step)) + 1;
    if (len <= 0) {
      return [];
    }

    const result = new Array<number>(len);
    for (let i = 0; i < len; i++) {
      result[i] = start + i * step;
    }

    return result;
  }

  private evalBinary(operator: string, leftExpr: Expression, rightExpr: Expression): unknown {
    // `x is defined`, `x is not empty`: a Twig test names a question about the value, not a variable to compare it
    // with. Read as a comparison, `defined` was a variable nobody set, so `anything is defined` asked whether the
    // value was undefined — true exactly when it was not defined.
    const testName = testNameOf(rightExpr);
    if ((operator === 'is' || operator === 'is not') && testName !== undefined) {
      const test = TESTS[testName];
      if (test) {
        const answer = test(this.evalExpression(leftExpr));

        return operator === 'is' ? answer : !answer;
      }
    }

    if (operator === 'or') {
      return isTruthy(this.evalExpression(leftExpr)) || isTruthy(this.evalExpression(rightExpr));
    }
    if (operator === 'and') {
      return isTruthy(this.evalExpression(leftExpr)) && isTruthy(this.evalExpression(rightExpr));
    }

    const left = this.evalExpression(leftExpr);
    const right = this.evalExpression(rightExpr);

    // Fast path: when both operands are already numbers, skip Number() conversion.
    const bothNum = typeof left === 'number' && typeof right === 'number';

    switch (operator) {
      case '+':
        return bothNum ? left + right : Number(left) + Number(right);
      case '-':
        return bothNum ? left - right : Number(left) - Number(right);
      case '*':
        return bothNum ? left * right : Number(left) * Number(right);
      case '/':
        return bothNum ? left / right : Number(left) / Number(right);
      case '//':
        return Math.floor(Number(left) / Number(right));
      case '**':
        return Number(left) ** Number(right);
      case 'starts with':
        return typeof left === 'string' && left.startsWith(serializeValue(right));
      case 'ends with':
        return typeof left === 'string' && left.endsWith(serializeValue(right));
      case '%':
        return bothNum ? left % right : Number(left) % Number(right);
      case '==':
        return sameValue(left, right);
      case '!=':
        return !sameValue(left, right);
      case '>':
        return bothNum ? left > right : order(left, right) > 0;
      case '<':
        return bothNum ? left < right : order(left, right) < 0;
      case '>=':
        return bothNum ? left >= right : order(left, right) >= 0;
      case '<=':
        return bothNum ? left <= right : order(left, right) <= 0;
      case 'in':
        return valueIn(left, right);
      case 'not in':
        return !valueIn(left, right);
      case 'same as':
        return left === right;
      case 'divisible by': {
        const divisor = Number(right);

        return divisor !== 0 && Number.isFinite(divisor) && Number(left) % divisor === 0;
      }
      case 'is':
        return left === right;
      case 'is not':
        return left !== right;
      default:
        return false;
    }
  }
}
