/** Where an agent is asked to work: the space, the sketch, and the page in hand if one is. */
export type AgentPlace = {
  space: string;
  sketch: { id: string; title: string };
  page?: { id: string; title: string };
};

/**
 * What a person asks their agent for, said so it can do it at once: which space, sketch and page — by name and id —
 * the tools to read and write it with, and to build it as it should convert. The agent joins as a collaborator over
 * the MCP (the header's Agent), and its writes are played on the sketch as a cursor.
 */
export const agentPrompt = ({ space, sketch, page }: AgentPlace, ask: string): string => {
  const where = page
    ? `on the page "${page.title}" (pageId \`${page.id}\`) of the sketch "${sketch.title}" (sketchId \`${sketch.id}\`)`
    : `on the sketch "${sketch.title}" (sketchId \`${sketch.id}\`) — a new page of it, clear of the rest`;

  return [
    `In the Plitzi space "${space}", ${where}: ${ask.trim() || 'what this page needs next'}.`,
    '',
    `Read it first with plitzi_sketches { sketchId: "${sketch.id}"${page ? `, pageId: "${page.id}"` : ''} }, then write with plitzi_sketch { action: "write" }.`,
    "Use the space's own tokens and components, layers for what belongs together, and nothing on anything: what sits side by side converts as a row that stacks on a phone.",
    'It is a sketch: nothing of it reaches the space until I choose a page.'
  ].join('\n');
};
