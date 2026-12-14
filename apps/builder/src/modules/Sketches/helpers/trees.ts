import type { Element, Schema } from '@plitzi/sdk-shared';
import type { SketchPageSource } from '@plitzi/sdk-shared/sketch';

/** A sketch page taken from the space: a page of it, a part of one, or a component. */
export type TakenSource = Extract<SketchPageSource, { kind: 'space-page' | 'space-part' | 'space-component' }>;

export const isTakenSource = (source: SketchPageSource): source is TakenSource =>
  source.kind === 'space-page' || source.kind === 'space-part' || source.kind === 'space-component';

/** Where a taken page is written back, in the space as it is now. */
export type TakenTree = {
  /** The tree that holds it: the pages', or the component's. */
  flat: Readonly<Record<string, Element>>;
  /** What is written back: the page, the part, or the component's root. */
  rootId: string;
  /** The root its elements name: the page they are on, or the component's root. */
  treeRootId: string;
  /** What the sketch page is marked as made into once written. */
  into: { spacePageId: string } | { componentId: string };
};

/** The tree a taken page is written back to, or nothing when what it was taken from is gone from the space. */
export const takenTreeOf = (
  schema: Pick<Schema, 'flat' | 'components'>,
  source: TakenSource
): TakenTree | undefined => {
  if (source.kind === 'space-component') {
    const component = Object.hasOwn(schema.components, source.componentId)
      ? schema.components[source.componentId]
      : undefined;

    return component && Object.hasOwn(component.flat, component.rootId)
      ? {
          flat: component.flat,
          rootId: component.rootId,
          treeRootId: component.rootId,
          into: { componentId: component.id }
        }
      : undefined;
  }

  const rootId = source.kind === 'space-part' ? source.elementId : source.pageId;

  return Object.hasOwn(schema.flat, rootId)
    ? { flat: schema.flat, rootId, treeRootId: source.pageId, into: { spacePageId: source.pageId } }
    : undefined;
};

/** What a taken page is written back to, as a person reads it. */
export const takenFromWords = (source: TakenSource, rootId: string): string =>
  source.kind === 'space-component'
    ? `its component “${source.componentId}”`
    : source.kind === 'space-part'
      ? `the part “${rootId}” of its page`
      : 'its page';
