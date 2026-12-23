import { processTwigParam } from './processTwig';
import { hasTemplateSyntax } from '../tokens/hasTemplateSyntax';

/**
 * How far into an authored object param the resolver goes: it stops a value that refers to itself from being walked for
 * ever, and is deeper than any authored param.
 */
const MAX_PARAM_DEPTH = 5;

const resolve = (value: unknown, scope: Record<string, unknown>, depth: number): unknown => {
  if (typeof value === 'string') {
    return hasTemplateSyntax(value) ? processTwigParam(value, scope) : value;
  }

  if (depth >= MAX_PARAM_DEPTH || value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(entry => resolve(entry, scope, depth + 1));
  }

  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, resolve(entry, scope, depth + 1)]));
};

/**
 * One step param, resolved against the flow's scope — the ONE resolver for the browser's flows and a server action's
 * steps, so a param means the same on both sides.
 *
 * The param as the author wrote it is a template whatever it holds: a condition, a loop or an object literal as much as
 * a name — which is why it runs on any template syntax, not only on what `hasValidToken` recognises (it answers a
 * narrower question, for attributes, where the text around a token is prose). What it resolves to is data, and is never
 * read as a template again: a visitor's text is in the scope, and a review that read `{{ clients.value|json_encode }}`,
 * handed from one step to the next, came back with the clients another step had read.
 *
 * Every string of it, wherever it sits: a param written as an object — a call's `input`, an answer's `values` — has each
 * value its own template, so a quotation mark or a newline in one needs no escaping, where a line of JSON text would
 * stop being JSON.
 */
export const resolveStepParam = (param: unknown, scope: Record<string, unknown>): unknown => resolve(param, scope, 0);
