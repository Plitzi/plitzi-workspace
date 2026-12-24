import { describe, it, expect } from 'vitest';

import { SpaceEvents, spaceEventSchemas, validateSpaceEvent } from './spaceEvents';

import type { Element } from '../types';

const element = { id: 'el1', attributes: {}, definition: { label: 'L', type: 'text', styleSelectors: {} } } as Element;

describe('the space event vocabulary', () => {
  it('names exactly the events it can validate — one list, not two', () => {
    expect(Object.keys(SpaceEvents)).toEqual(Object.keys(spaceEventSchemas));
    expect(Object.entries(SpaceEvents).every(([key, value]) => key === value)).toBe(true);
  });

  it('rejects an event nobody declared', () => {
    const result = validateSpaceEvent('SPACE_MADE_UP' as 'SPACE_UPDATE_ELEMENT', { element });

    expect(result.ok).toBe(false);
  });
});

describe('what a payload has to look like', () => {
  it('accepts what the mutation publishes', () => {
    expect(validateSpaceEvent('SPACE_UPDATE_ELEMENT', { element }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_REMOVE_PAGE', { pageId: 'p1' }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_UPDATE_SETTINGS', { path: 'a.b', value: 3 }).ok).toBe(true);
  });

  /** A plugin travels as the space lists it — what a builder needs to load its definition without asking again. */
  it('carries a plugin whole, and refuses one without an address to load it from', () => {
    const plugin = { type: 'seatPicker', resource: 'https://cdn.test/seat-picker.zip', settings: {} };

    expect(validateSpaceEvent('SPACE_ADD_PLUGIN', { plugin }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_UPDATE_PLUGIN', { plugin: { ...plugin, settings: { rows: 12 } } }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_REMOVE_PLUGIN', { pluginType: 'seatPicker' }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_ADD_PLUGIN', { plugin: { type: 'seatPicker', settings: {} } }).ok).toBe(false);
  });

  it('names the area of the space that was written and who wrote it, and refuses one the space does not have', () => {
    expect(validateSpaceEvent('SPACE_AREA_UPDATED', { area: 'data' }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_AREA_UPDATED', { area: 'data', by: { instanceId: 'agent-1' } }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_AREA_UPDATED', { area: 'weather' }).ok).toBe(false);
  });

  it('carries a journey played on the server, step by step and once it ends', () => {
    const step = { run: 'r1', test: 'orders', at: 0, of: 2, played: 3, steps: 7, ok: true };
    expect(validateSpaceEvent('SPACE_TESTS_PLAYING', step).ok).toBe(true);
    expect(
      validateSpaceEvent('SPACE_TESTS_PLAYING', { ...step, ended: true, frame: 'data:image/jpeg;base64,AA' }).ok
    ).toBe(true);
    expect(validateSpaceEvent('SPACE_TESTS_PLAYING', { ...step, of: 0 }).ok).toBe(false);
  });

  it('rejects a payload missing what the handler will read', () => {
    const result = validateSpaceEvent('SPACE_MOVE_ELEMENT', { from: 'a', to: 'b', elementId: 'el1' });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues.map(issue => issue.path)).toContain('dropPosition');
  });

  /**
   * The four mismatches the typed publisher found when the two vocabularies were merged. They are here so the shapes
   * stay pinned to what the server actually sends, rather than to what a payload type once claimed.
   */
  it('pins SPACE_UPDATED to a schema whose `flat` is a list, not the keyed map an MCP write holds', () => {
    expect(validateSpaceEvent('SPACE_UPDATED', { schema: { flat: [element], pages: ['el1'] } }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_UPDATED', { schema: { flat: { el1: element }, pages: ['el1'] } }).ok).toBe(false);
  });

  // Who made it, for a builder to play an agent's change as it arrives; a change by nobody in particular says nobody.
  it('carries who made SPACE_UPDATED when it is a collaborator the builders show, and nothing else in its place', () => {
    const schema = { flat: [element], pages: ['el1'] };
    const made = validateSpaceEvent('SPACE_UPDATED', { schema, by: { instanceId: 'agent-4-claude' } });

    expect(made.ok && made.data.by).toEqual({ instanceId: 'agent-4-claude' });
    expect(validateSpaceEvent('SPACE_UPDATED', { schema, by: { instanceId: 4 } }).ok).toBe(false);
  });

  it('pins the snippet events to `style`, which is the field the publisher sends', () => {
    const snippet = { element, to: 'root', dropPosition: 'inside', style: { platform: {} } };

    expect(validateSpaceEvent('SPACE_ADD_SNIPPET', snippet).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_ADD_SNIPPET', { ...snippet, style: undefined, styles: {} }).ok).toBe(false);
  });

  it('pins STYLE_UPDATED to the three parts a style edit publishes, not a whole Style', () => {
    expect(validateSpaceEvent('STYLE_UPDATED', { platform: {}, variables: {}, cache: '.a{}' }).ok).toBe(true);
    expect(validateSpaceEvent('STYLE_UPDATED', { platform: {}, variables: {} }).ok).toBe(false);
  });
});

// A setting is a word, a switch, a list or a record — the visitors' roles, the tenants' contract — or nothing, removed:
// held to primitives, a receiving builder refused the event, and another collaborator's change never reached it.
describe('a setting changed, as the builders read it', () => {
  it('carries whatever a setting holds, removed included', () => {
    expect(validateSpaceEvent('SPACE_UPDATE_SETTINGS', { path: 'visitorRoles', value: { roles: ['member'] } }).ok).toBe(
      true
    );
    expect(validateSpaceEvent('SPACE_UPDATE_SETTINGS', { path: 'tenants', value: undefined }).ok).toBe(true);
    expect(validateSpaceEvent('SPACE_UPDATE_SETTINGS', { path: 'title', value: 'Shop' }).ok).toBe(true);
  });

  it('names the setting it changes', () => {
    expect(validateSpaceEvent('SPACE_UPDATE_SETTINGS', { value: 'Shop' }).ok).toBe(false);
  });

  // A style variable is text, or text per scheme: a number is no CSS value, and its event is refused as the type is.
  it('carries a style variable as the space keeps it', () => {
    expect(validateSpaceEvent('STYLE_ADD_VARIABLE', { category: 'spacing', name: 'gap', value: '8px' }).ok).toBe(true);
    expect(
      validateSpaceEvent('STYLE_UPDATE_VARIABLE', {
        category: 'shadow',
        name: 'lift',
        value: { default: '0 1px #000' }
      }).ok
    ).toBe(true);
    expect(validateSpaceEvent('STYLE_ADD_VARIABLE', { category: 'spacing', name: 'gap', value: 8 }).ok).toBe(false);
  });
});
