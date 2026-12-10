import { describe, expect, it } from 'vitest';

import { placeAfterElement, placeAfterMouse, placeOfSnapshot } from './collaboratorPlaces';

import type { CollaboratorMouse } from './collaboratorPlaces';
import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';

const move = (rootId: string, anchorId: string): CollaboratorMouse => ({
  action: 'mouseMove',
  rootId,
  instanceId: 'ana',
  anchorId,
  x: 0.5,
  y: 0.5,
  dx: 0,
  dy: 0,
  zoom: 1
});

describe('placeAfterMouse', () => {
  it('is the root and the cursor of the last move', () => {
    const place = placeAfterMouse(undefined, move('home', 'hero'));

    expect(place).toEqual({ rootId: 'home', mouse: move('home', 'hero') });
    expect(placeAfterMouse(place, move('home', 'card')).mouse).toMatchObject({ anchorId: 'card' });
  });

  it('keeps what they selected on the root, and drops the cursor when it leaves the canvas', () => {
    const selected = placeAfterElement(placeAfterMouse(undefined, move('home', 'hero')), {
      action: 'selected',
      rootId: 'home',
      id: 'hero',
      instanceId: 'ana'
    });

    expect(placeAfterMouse(selected, { action: 'mouseLeave', rootId: 'home', instanceId: 'ana' })).toEqual({
      rootId: 'home',
      selected: 'hero'
    });
  });

  // They opened another page: what they pointed at and selected on the last one is not where they are.
  it('leaves the last root’s cursor and selection behind on another root', () => {
    const before = { rootId: 'home', mouse: move('home', 'hero'), selected: 'hero' };

    expect(placeAfterMouse(before, { action: 'mouseEnter', rootId: 'about', instanceId: 'ana' })).toEqual({
      rootId: 'about'
    });
  });
});

describe('placeAfterElement', () => {
  it('is what they selected, on its root', () => {
    expect(placeAfterElement(undefined, { action: 'selected', rootId: 'home', id: 'cta', instanceId: 'ana' })).toEqual({
      rootId: 'home',
      selected: 'cta'
    });
  });

  // Opening another page clears the selection, and that is published: it says where they went, cursor or not.
  it('moves them to the root a cleared selection names', () => {
    const before = { rootId: 'home', mouse: move('home', 'hero'), selected: 'hero' };

    expect(placeAfterElement(before, { action: 'selected', rootId: 'about', instanceId: 'ana' })).toEqual({
      rootId: 'about'
    });
  });

  it('changes nothing for what they only hover', () => {
    const before = { rootId: 'home', selected: 'hero' };

    expect(placeAfterElement(before, { action: 'hovered', rootId: 'about', id: 'x', instanceId: 'ana' })).toBe(before);
  });
});

describe('placeOfSnapshot', () => {
  it('is what they had selected when this builder connected, or nothing', () => {
    const collaborator = {
      elementState: { selected: { elementId: 'hero', rootId: 'home' } }
    } as unknown as SubscriptionCollaborator;

    expect(placeOfSnapshot(collaborator)).toEqual({ rootId: 'home', selected: 'hero' });
    expect(placeOfSnapshot({} as SubscriptionCollaborator)).toBeUndefined();
  });
});
