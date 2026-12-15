import { SKETCH_FIDELITY_SAID, childrenOf } from '@plitzi/sdk-shared/sketch';

import type {
  Sketch,
  SketchIssue,
  SketchLook,
  SketchNode,
  SketchPage,
  SketchPageSource
} from '@plitzi/sdk-shared/sketch';

/**
 * A sketch as an agent reads it — never its JSON: one line per page, layer and object, nested as the layers are, the
 * top of each layer last. What it is made of, every id it writes against.
 */

const round = (value: number): string => String(Math.round(value));

const quote = (words: string): string => {
  const line = words.replace(/\s+/g, ' ').trim();

  return `"${line.length > 80 ? `${line.slice(0, 77)}…` : line}"`;
};

const lookParts = (look: SketchLook): string[] => {
  const parts: string[] = [];
  if (look.fill !== undefined) {
    parts.push(`fill ${look.fill}`);
  }

  if (look.color !== undefined) {
    parts.push(`colour ${look.color}`);
  }

  const type = [
    look.font,
    look.fontSize === undefined ? undefined : round(look.fontSize),
    look.fontWeight === 700 ? 'bold' : look.fontWeight === undefined ? undefined : String(look.fontWeight)
  ].filter((part): part is string => part !== undefined);
  if (type.length > 0) {
    parts.push(`font ${type.join(' ')}`);
  }

  if (look.lineHeight !== undefined) {
    parts.push(`leading ${String(look.lineHeight)}`);
  }

  if (look.textAlign !== undefined) {
    parts.push(`align ${look.textAlign}`);
  }

  if (look.radius !== undefined) {
    parts.push(`radius ${round(look.radius)}`);
  }

  if (look.border !== undefined) {
    parts.push(`border ${round(look.border.width)} ${look.border.color}`);
  }

  if (look.shadow !== undefined) {
    parts.push(`shadow ${look.shadow}`);
  }

  if (look.opacity !== undefined) {
    parts.push(`opacity ${String(look.opacity)}`);
  }

  return parts;
};

const sourceOf = (source: SketchPageSource, titles: Record<string, string>): string => {
  switch (source.kind) {
    case 'empty':
      return '';
    case 'space-page':
      return `, from the space's page ${source.pageId}`;
    case 'space-part':
      return `, from ${source.elementId} of the space's page ${source.pageId}`;
    case 'space-component':
      return `, from the space's component ${source.componentId}`;
    case 'sketch-page':
      return `, from page ${source.pageId}${titles[source.pageId] ? ` ${quote(titles[source.pageId] ?? '')}` : ''}`;
    case 'loose':
      return ', loose on the sketch: what is put down outside every page, never converted';
  }
};

const nodeLine = (node: SketchNode, titles: Record<string, string>, problems: readonly SketchIssue[]): string => {
  const at = `at (${round(node.box.x)}, ${round(node.box.y)}) ${round(node.box.width)}×${round(node.box.height)}`;
  const parts: string[] = [];
  let head: string;
  if (node.type === 'layer') {
    head = `${node.id} layer${node.name ? ` ${quote(node.name)}` : ''}`;
    const { arrangement } = node;
    parts.push(
      arrangement.mode === 'free'
        ? 'free'
        : `${arrangement.mode}${arrangement.mode === 'grid' ? ` of ${String(arrangement.columns)}` : ''}, gap ${round(arrangement.gap)}, padding ${round(arrangement.padding)}, align ${arrangement.align}`
    );
  } else {
    const words = node.kind === 'image' ? node.alt : node.text;
    head = `${node.id} ${node.kind}`;
    if (node.kind === 'component' && node.component) {
      const props = Object.entries(node.component.props).map(([name, value]) => `${name}=${JSON.stringify(value)}`);
      head += ` ${node.component.id}${props.length > 0 ? ` ${props.join(' ')}` : ''}`;
    } else if (words) {
      head += ` ${quote(words)}`;
    }

    if (node.name) {
      parts.push(`named ${quote(node.name)}`);
    }

    if (node.kind === 'image') {
      parts.push(
        node.picture
          ? `picture ${node.picture.id} ${round(node.picture.width)}×${round(node.picture.height)}`
          : node.src
            ? `src ${node.src}`
            : 'no picture'
      );
    }

    if (node.shape) {
      parts.push(node.shape);
    }

    if (node.placeholder) {
      parts.push(`placeholder ${quote(node.placeholder)}`);
    }

    if (node.classes && node.classes.length > 0) {
      parts.push(`classes ${node.classes.join(' ')}`);
    }
  }

  parts.push(...lookParts(node.look));
  if (node.box.rotation !== 0) {
    parts.push(`turned ${String(node.box.rotation)}°`);
  }

  parts.push(`z ${String(node.z)}`, `v${String(node.version)}`);
  if (node.type === 'object' && node.linkTo) {
    parts.push(`goes to ${node.linkTo}${titles[node.linkTo] ? ` ${quote(titles[node.linkTo] ?? '')}` : ''}`);
  }

  if (node.hidden) {
    parts.push('hidden');
  }

  if (node.locked) {
    parts.push('locked');
  }

  for (const [code, why] of Object.entries(node.intents ?? {})) {
    parts.push(`intent ${code}: ${why ?? ''}`);
  }

  for (const problem of problems.filter(
    candidate => candidate.nodeId === node.id && candidate.intended === undefined
  )) {
    parts.push(`! ${problem.code}`);
  }

  return `${head} ${at} [${parts.join('; ')}]`;
};

/** A page in lines: its own, then its layers and objects nested, the top of each layer last. */
export const describeSketchPage = (
  page: SketchPage,
  /** The sketch's pages' titles, for where links go. */
  titles: Record<string, string> = {},
  problems: readonly SketchIssue[] = []
): string => {
  const tries = Object.entries(page.tries).map(([name, value]) => `${name} ${value ?? ''}`);
  const lines = [
    `page ${page.id} ${quote(page.title)} ${round(page.width)}×${round(page.height)} at (${round(page.x)}, ${round(page.y)}), ${page.breakpoint}${page.fidelity ? `, ${SKETCH_FIDELITY_SAID[page.fidelity]}` : ''}${page.scheme ? `, ${page.scheme}` : ''}${sourceOf(page.source, titles)}${tries.length > 0 ? `; tries: ${tries.join(', ')}` : ''}`
  ];
  if (page.converted?.spacePageId) {
    lines.push(`  made the space's page ${page.converted.spacePageId}`);
  } else if (page.converted?.componentId) {
    lines.push(`  made, or written into, the space's component ${page.converted.componentId}`);
  }

  if (page.note) {
    lines.push(`  note: ${page.note}`);
  }

  const walk = (parentId: string, depth: number) => {
    for (const node of childrenOf(page, parentId)) {
      lines.push(`${'  '.repeat(depth)}- ${nodeLine(node, titles, problems)}`);
      if (node.type === 'layer') {
        walk(node.id, depth + 1);
      }
    }
  };
  walk(page.id, 0);
  if (Object.keys(page.nodes).length === 0) {
    lines.push('- (empty)');
  }

  const open = problems.filter(problem => problem.intended === undefined);
  if (open.length > 0) {
    lines.push(
      `problems: ${String(open.length)} — ${open.map(problem => `${problem.nodeId ?? 'page'} ${problem.code}`).join(', ')}`
    );
  }

  return lines.join('\n');
};

/** A sketch in lines: its pages one each, its flows, its notes and references — the pages' layers read one by one. */
export const describeSketch = (sketch: Sketch, pages: Record<string, SketchPage>): string => {
  const flows = sketch.flows.length;
  const lines = [
    `sketch ${sketch.id} ${quote(sketch.title)} — ${String(sketch.pageIds.length)} page${sketch.pageIds.length === 1 ? '' : 's'}, ${String(flows)} flow${flows === 1 ? '' : 's'}`
  ];
  for (const id of sketch.pageIds) {
    const page = Object.hasOwn(pages, id) ? pages[id] : undefined;
    if (page) {
      lines.push(
        `- page ${page.id} ${quote(page.title)} at (${round(page.x)}, ${round(page.y)}) ${round(page.width)}×${round(page.height)}, ${String(Object.keys(page.nodes).length)} layers and objects${page.note ? `; ${quote(page.note)}` : ''}`
      );
    }
  }

  for (const flow of sketch.flows) {
    lines.push(`- flow ${flow.id} ${quote(flow.name)}: ${flow.pageIds.join(' → ')} (starts at ${flow.startPageId})`);
  }

  for (const note of sketch.notes) {
    lines.push(
      `- note ${note.id} ${quote(note.text)} at (${round(note.x)}, ${round(note.y)}) ${round(note.width)}×${round(note.height)}`
    );
  }

  for (const reference of sketch.references) {
    lines.push(
      `- reference ${reference.id} ${quote(reference.title)} at (${round(reference.x)}, ${round(reference.y)}) ${round(reference.width)}×${round(reference.height)}, picture ${round(reference.picture.width)}×${round(reference.picture.height)}`
    );
  }

  return lines.join('\n');
};
