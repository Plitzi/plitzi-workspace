import { processTwigParam } from './processTwig';
import { hasTemplateSyntax } from '../tokens/hasTemplateSyntax';

/**
 * One step param, resolved against the flow's scope — the ONE resolver for the browser's flows and a server action's
 * steps, so a param means the same on both sides.
 *
 * The param as the author wrote it is a template whatever it holds: a condition, a loop or an object literal as much as
 * a name — which is why it runs on any template syntax, not only on what `hasValidToken` recognises (it answers a
 * narrower question, for attributes, where the text around a token is prose). What it resolves to is data, and is never
 * read as a template again: a visitor's text is in the scope, and a review that read `{{ clients.value|json_encode }}`,
 * handed from one step to the next, came back with the clients another step had read.
 */
export const resolveStepParam = (template: string, scope: Record<string, unknown>): unknown =>
  hasTemplateSyntax(template) ? processTwigParam(template, scope) : template;
