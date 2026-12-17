import { describe, expect, it } from 'vitest';

import { deleteKeyframes } from './deleteKeyframes';
import { patchSettings } from './patchSettings';
import { upsertKeyframes } from './upsertKeyframes';
import { emptySpace } from '../../../../helpers';
import { applyOperations } from '../../../apply/dispatch';
import { settingsToAI } from '../translator';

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

  // Kept among the style's operations, a batch of them saved the style document and never the settings they write: the
  // answer said persisted, and the keyframes were gone on the next read.
  it('are saved with the settings they are written in, and refused on a branch', () => {
    const draft = applyOperations(emptySpace(), env, [spin]);
    const branch = applyOperations(emptySpace(), { environment: 'main', branch: 'spring' }, [spin]);

    expect([draft.changedSchema, draft.changedStyle]).toEqual([true, false]);
    expect(branch.errors.map(error => error.code)).toEqual(['not-on-a-branch']);
  });

  // Written by hand under the same name, after the block, it was the one the page played.
  it('take the place of one written by hand under their name, and remove one by its name', () => {
    const space = emptySpace();
    space.schema.settings.customCss =
      '@keyframes rl-spin { to { opacity: 0 } }\n\n@keyframes rl-fall { to { top: 0 } }';
    upsertKeyframes(space, env, spin);
    deleteKeyframes(space, env, { type: 'deleteKeyframes', name: 'rl-fall' });

    expect(settingsToAI(space.schema)).toMatchObject({ keyframes: { 'rl-spin': spin.frames } });
    expect(settingsToAI(space.schema).customCss).toBeUndefined();
  });
});
