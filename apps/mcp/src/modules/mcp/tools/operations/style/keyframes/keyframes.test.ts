import { describe, expect, it } from 'vitest';

import { deleteKeyframes } from './deleteKeyframes';
import { upsertKeyframes } from './upsertKeyframes';
import { emptySpace } from '../../../../helpers';
import { patchSettings } from '../../schema/settings/patchSettings';
import { settingsToAI } from '../../schema/translator';

import type { UpsertKeyframes } from './upsertKeyframes';

const env = { environment: 'main' } as const;

const spin: UpsertKeyframes = {
  type: 'upsertKeyframes',
  name: 'rl-spin',
  frames: { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } }
};

// Keyframes went into customCss as raw CSS, unchecked: a typo in a frame animated nothing, and a renamed one silently
// stopped every class that played it.
describe('a space’s keyframes', () => {
  it('are declared apart from its CSS, read back as what they are, and replaced whole', () => {
    const space = emptySpace();
    space.schema.settings.customCss = 'body { margin: 0 }';

    expect(upsertKeyframes(space, env, spin)).toMatchObject({ created: 1, staleResources: ['plitzi://settings/main'] });
    expect(upsertKeyframes(space, env, { ...spin, frames: { to: { opacity: 0 } } }).updated).toBe(1);

    const read = settingsToAI(space.schema);
    expect(read.keyframes).toEqual({ 'rl-spin': { to: { opacity: '0' } } });
    expect(read.customCss).toBe('body { margin: 0 }');
  });

  it('are checked as authoring checks them: name, offsets, every property', () => {
    const space = emptySpace();
    const before = space.schema.settings.customCss;
    const refused = (op: UpsertKeyframes) => upsertKeyframes(space, env, op).errors?.[0]?.message ?? '';

    expect(refused({ ...spin, name: 'plitzi-spin' })).toContain('plitzi-');
    expect(refused({ ...spin, frames: { halfway: { opacity: 1 } } })).toContain('not an offset');
    expect(refused({ ...spin, frames: { to: { 'no-such-thing': 1 } } })).toContain("Plitzi's style vocabulary");
    expect(refused({ ...spin, frames: { to: { background: 'var(--x)' } } })).toMatch(/^`background: var\(--x\)`/);
    expect(space.schema.settings.customCss).toBe(before);
  });

  it('are removed by name, and a name it does not have is said with the ones it has', () => {
    const space = emptySpace();
    upsertKeyframes(space, env, spin);

    expect(deleteKeyframes(space, env, { type: 'deleteKeyframes', name: 'rl-fall' }).errors?.[0]?.hint).toContain(
      '"rl-spin"'
    );
    expect(deleteKeyframes(space, env, { type: 'deleteKeyframes', name: 'rl-spin' }).deleted).toBe(1);
    expect(settingsToAI(space.schema).keyframes).toBeUndefined();
  });

  it('are kept when the space’s CSS is written again', () => {
    const space = emptySpace();
    upsertKeyframes(space, env, spin);
    patchSettings(space, env, { type: 'patchSettings', customCss: '.x { color: red }' });

    expect(settingsToAI(space.schema)).toMatchObject({
      customCss: '.x { color: red }',
      keyframes: { 'rl-spin': spin.frames }
    });
  });
});
