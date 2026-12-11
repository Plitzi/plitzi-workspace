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
