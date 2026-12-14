import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * Two pages of a sketch side by side, told apart (RFC 0022 § Trying a design): what is only on one, what both hold but
 * say or show differently, the tokens each tries. A layer or object is the same on both by its id (two takes of one
 * page of the space share the elements' ids), else by its name, else by its kind and words.
 */

export type SketchPageDifferences = {
  onlyHere: string[];
  onlyThere: string[];
  changed: string[];
  tries: string[];
};

const labelOf = (node: SketchNode): string =>
  node.name ??
  (node.type === 'object' ? `${node.kind}${node.text ? ` “${node.text.slice(0, 40)}”` : ''}` : `layer ${node.id}`);

const keyOf = (node: SketchNode): string =>
  node.type === 'object' ? `${node.kind}:${node.text ?? node.src ?? ''}` : `layer:${node.name ?? ''}`;

/** Each node of `here` paired with its fellow on `there`, by id, name, or kind and words. */
const pairsOf = (here: SketchPage, there: SketchPage): Map<string, SketchNode> => {
  const pairs = new Map<string, SketchNode>();
  const free = new Map(Object.entries(there.nodes));
  const take = (node: SketchNode, match: (other: SketchNode) => boolean): boolean => {
    const found = [...free.values()].find(match);
    if (!found) {
      return false;
    }

    pairs.set(node.id, found);
    free.delete(found.id);

    return true;
  };

  const nodes = Object.values(here.nodes);
  for (const strategy of [
    (node: SketchNode) => (other: SketchNode) => other.id === node.id,
    (node: SketchNode) => (other: SketchNode) => node.name !== undefined && other.name === node.name,
    (node: SketchNode) => (other: SketchNode) => keyOf(other) === keyOf(node)
  ]) {
    for (const node of nodes) {
      if (!pairs.has(node.id)) {
        take(node, strategy(node));
      }
    }
  }

  return pairs;
};

const differencesOf = (a: SketchNode, b: SketchNode): string[] => {
  const said: string[] = [];
  if (a.type === 'object' && b.type === 'object') {
    if ((a.text ?? '') !== (b.text ?? '')) {
      said.push(`words “${a.text ?? ''}” here, “${b.text ?? ''}” there`);
    }

    if ((a.src ?? a.picture?.id ?? '') !== (b.src ?? b.picture?.id ?? '')) {
      said.push('another picture');
    }
  }

  if (a.type === 'layer' && b.type === 'layer' && a.arrangement.mode !== b.arrangement.mode) {
    said.push(`a ${a.arrangement.mode} layer here, ${b.arrangement.mode} there`);
  }

  const mine = new Map<string, unknown>(Object.entries(a.look));
  const theirs = new Map<string, unknown>(Object.entries(b.look));
  for (const key of new Set([...mine.keys(), ...theirs.keys()])) {
    const here = mine.has(key) ? JSON.stringify(mine.get(key)) : 'unset';
    const there = theirs.has(key) ? JSON.stringify(theirs.get(key)) : 'unset';
    if (here !== there) {
      said.push(`${key} ${here} here, ${there} there`);
    }
  }

  if (Math.round(a.box.width) !== Math.round(b.box.width) || Math.round(a.box.height) !== Math.round(b.box.height)) {
    said.push(
      `${String(Math.round(a.box.width))}×${String(Math.round(a.box.height))} here, ${String(Math.round(b.box.width))}×${String(Math.round(b.box.height))} there`
    );
  }

  return said;
};

/** What tells page `here` from page `there`, in a person's words. */
export const sketchPageDifferences = (here: SketchPage, there: SketchPage): SketchPageDifferences => {
  const pairs = pairsOf(here, there);
  const paired = new Set([...pairs.values()].map(node => node.id));
  const tries = [...new Set([...Object.keys(here.tries), ...Object.keys(there.tries)])].flatMap(token => {
    const mine = here.tries[token];
    const theirs = there.tries[token];

    return mine === theirs ? [] : [`${token}: ${mine ?? 'the space’s'} here, ${theirs ?? 'the space’s'} there`];
  });

  return {
    onlyHere: Object.values(here.nodes)
      .filter(node => !pairs.has(node.id))
      .map(labelOf),
    onlyThere: Object.values(there.nodes)
      .filter(node => !paired.has(node.id))
      .map(labelOf),
    changed: [...pairs.entries()].flatMap(([id, other]) => {
      const said = differencesOf(here.nodes[id], other);

      return said.length > 0 ? [`${labelOf(here.nodes[id])}: ${said.join('; ')}`] : [];
    }),
    tries
  };
};
