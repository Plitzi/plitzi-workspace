import { pageNameOf } from '@pmodules/Reviews/helpers';

import type { Element } from '@plitzi/sdk-shared';
import type { TSpaceDecision } from '@plitzi/sdk-shared/network';
import type { UsageIndex } from '@pmodules/Usages/helpers/usageIndex';

const usedBy = (count: number): string =>
  count === 0 ? 'unused' : `used by ${String(count)} ${count === 1 ? 'element' : 'elements'}`;

/**
 * The design system written down, from where the space uses it: its classes, its tokens and variables, its components
 * — each with how many elements use it — as Markdown, to read or hand over.
 */
export const designSystemMarkdown = (space: string, index: UsageIndex): string =>
  [
    `# ${space}: the design system`,
    '',
    `## Components (${String(index.components.length)})`,
    ...index.components.map(item => `- **${item.name}** — ${usedBy(item.elements.length)}`),
    '',
    `## Classes (${String(index.classes.length)})`,
    ...index.classes.map(item => `- \`${item.name}\` — ${usedBy(item.elements.length)}`),
    '',
    `## Tokens and variables (${String(index.variables.length)})`,
    ...index.variables.map(
      item => `- \`${item.name}\`${item.detail ? ` (${item.detail})` : ''} — ${usedBy(item.elements.length)}`
    )
  ].join('\n');

/** What a decision is about, as a select keeps it: `page:<id>`, `element:<id>`, or nothing. */
export const aboutKey = (about: { pageId?: string; elementId?: string } | undefined): string => {
  if (about?.elementId) {
    return `element:${about.elementId}`;
  }

  return about?.pageId ? `page:${about.pageId}` : '';
};

export const aboutOfKey = (key: string): { pageId?: string; elementId?: string } => {
  if (key.startsWith('element:')) {
    return { elementId: key.slice('element:'.length) };
  }

  return key.startsWith('page:') ? { pageId: key.slice('page:'.length) } : {};
};

/** Who wrote a decision and when, as a person reads it: an agent's said as the person's, through it. */
export const decisionByline = (note: {
  by: { name: string };
  client?: string | null;
  at: number;
  updatedAt?: number | null;
}) =>
  [
    `@${note.by.name}${note.client ? ` via ${note.client}` : ''}`,
    new Date(note.at).toLocaleDateString(),
    ...(note.updatedAt ? [`changed ${new Date(note.updatedAt).toLocaleDateString()}`] : [])
  ].join(' · ');

export const decisionsOf = (response: { SpaceDecisions: TSpaceDecision[] } | undefined) =>
  response?.SpaceDecisions ?? [];

/** What a decision is about, named as the builder shows it: the page's name, the element's label. */
export const aboutLabelOf = (
  about: { pageId?: string | null; elementId?: string | null },
  flat: Record<string, Element>
): string | undefined => {
  if (about.elementId) {
    const element = Object.hasOwn(flat, about.elementId) ? flat[about.elementId] : undefined;

    return element ? element.definition.label || about.elementId : `${about.elementId} (removed)`;
  }

  return about.pageId ? `Page ${pageNameOf(flat, about.pageId)}` : undefined;
};
