import type { Element, ElementInteraction } from '@plitzi/sdk-shared';

/** A reference an element of a tree makes, before it is known which pages that tree is drawn on. */
export type TreeReference =
  | {
      kind: 'call';
      action: string;
      via: 'flow' | 'data';
      elementId: string;
      event?: { action: string; title: string };
    }
  | { kind: 'link'; target: { page: string } | { path: string }; via: 'link' | 'navigate'; elementId: string };

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const isTemplate = (value: string): boolean => value.includes('{{') || value.includes('{%');

/** A page named with a section — `pricing#plans` — or a path with one, or with a query: what is before them. */
const withoutFragment = (value: string): string => value.split('#')[0].split('?')[0];

/** Where a link or a `navigate` goes, written out: a page by id or a path of the space — never one a template builds. */
const targetOf = (mode: string, value: string): { page: string } | { path: string } | undefined => {
  const written = withoutFragment(value);
  if (!written || isTemplate(written) || /^[a-z][a-z0-9+.-]*:/i.test(written) || written.startsWith('//')) {
    return undefined;
  }

  if (mode === 'internal') {
    return { path: `/${written}`.replaceAll(/\/+/g, '/') };
  }

  return mode === 'page' ? { page: written.replace(/^\/+/, '') } : undefined;
};

/** The step that starts each flow of an element, by the flow's id. */
const triggersOf = (interactions: Record<string, ElementInteraction>): Map<string, ElementInteraction> =>
  new Map(
    Object.values(interactions)
      .filter(node => node.type === 'trigger')
      .map(node => [node.flowId, node])
  );

/**
 * What one element refers to: the server actions its flows run and its server provider reads, the pages its link and
 * its flows' `navigate` steps go to. A step switched off still says what it would do: the map shows the design.
 */
export const elementReferences = (element: Element): TreeReference[] => {
  const references: TreeReference[] = [];
  const { attributes, definition } = element;
  if (definition.type === 'apiContainer') {
    const action = text(attributes.action);
    if (action && !isTemplate(action)) {
      references.push({ kind: 'call', action, via: 'data', elementId: element.id });
    }
  }

  if (definition.type === 'link') {
    const target = targetOf(text(attributes.mode) || 'page', text(attributes.href));
    if (target) {
      references.push({ kind: 'link', target, via: 'link', elementId: element.id });
    }
  }

  const interactions = definition.interactions ?? {};
  const triggers = triggersOf(interactions);
  for (const node of Object.values(interactions)) {
    if (node.type !== 'globalCallback') {
      continue;
    }

    if (node.action === 'runServerAction') {
      const action = text(node.params.actionId);
      if (action && !isTemplate(action)) {
        const trigger = triggers.get(node.flowId);
        references.push({
          kind: 'call',
          action,
          via: 'flow',
          elementId: element.id,
          ...(trigger ? { event: { action: trigger.action, title: trigger.title || trigger.action } } : {})
        });
      }
    } else if (node.action === 'navigate') {
      const target = targetOf(text(node.params.urlType) || 'page', text(node.params.url));
      if (target) {
        references.push({ kind: 'link', target, via: 'navigate', elementId: element.id });
      }
    }
  }

  return references;
};
