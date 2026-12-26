import type { Text } from './packedText';
import type { PagePicture } from './pagePicture';
import type { E2eStep, E2eTest } from '@plitzi/sdk-shared';

/** The pictures of the tests, by test and by step: a step moved keeps its own, one changed has none until it is played. */
export type Pictures = Partial<Record<string, PicturesOfTest>>;

export type PicturesOfTest = Partial<Record<string, PagePicture>>;

/** The most a session keeps, in characters of pages: past it, the tests seen longest ago lose theirs. */
const MOST = 60_000_000;

/** A step as its pictures are kept by: what it does, and which it is of those that do the same. */
const keyOf = (steps: readonly E2eStep[], index: number): string => {
  const step = JSON.stringify(steps[index]);
  const same = steps.slice(0, index).filter(each => JSON.stringify(each) === step).length;

  return `${String(same)}:${step}`;
};

const lengthOf = (text: Text): number => (typeof text === 'string' ? text.length : text.size);

const weightOf = (pictures: PicturesOfTest): number =>
  Object.values(pictures).reduce(
    (sum, picture) => sum + (picture?.kind === 'page' ? lengthOf(picture.body) : (picture?.src.length ?? 0)),
    0
  );

/** The pictures with one more, of the step of `test` at `index`. */
export const withPicture = (
  pictures: Pictures,
  { id, steps }: Pick<E2eTest, 'id' | 'steps'>,
  index: number,
  picture: PagePicture
): Pictures => {
  const { [id]: own = {}, ...others } = pictures;
  // Every page of a test has the same head: kept once.
  const twin = Object.values(own).find(
    each => each?.kind === 'page' && picture.kind === 'page' && each.head === picture.head
  );
  const kept = twin?.kind === 'page' && picture.kind === 'page' ? { ...picture, head: twin.head } : picture;
  const next: [string, PicturesOfTest][] = Object.entries(others).flatMap(([key, value]) =>
    value ? [[key, value]] : []
  );
  next.push([id, { ...own, [keyOf(steps, index)]: kept }]);
  let weight = next.reduce((sum, [, value]) => sum + weightOf(value), 0);
  while (next.length > 1 && weight > MOST) {
    weight -= weightOf(next[0][1]);
    next.shift();
  }

  return Object.fromEntries(next);
};

/** The picture of each step of a test, in order. */
export const picturesOf = (
  pictures: Pictures,
  { id, steps }: Pick<E2eTest, 'id' | 'steps'>
): (PagePicture | undefined)[] => {
  const own = pictures[id] ?? {};

  return steps.map((_, index) => own[keyOf(steps, index)]);
};
