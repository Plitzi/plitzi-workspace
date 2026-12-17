import { describe, expect, it } from 'vitest';

import { deleteKeyframes } from './deleteKeyframes';
import { upsertKeyframes } from './upsertKeyframes';
import { emptySpace } from '../../../../helpers';
import { applyOperations } from '../../../apply/dispatch';
import { patchSettings } from '../../schema/settings/patchSettings';
import { settingsToAI } from '../../schema/translator';
import { keyframesToAI } from '../translator';

import type { UpsertKeyframes } from './upsertKeyframes';

const env = { environment: 'main' } as const;
const branchEnv = { environment: 'main', branch: 'spring' } as const;

const spin: UpsertKeyframes = {
  type: 'upsertKeyframes',
  name: 'rl-spin',
  frames: { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } }
};

// Keyframes went into customCss as raw CSS, unchecked: a typo in a frame animated nothing, and a renamed one silently
// stopped every class that played it. They are the style's now, beside its fonts.
describe('a space’s keyframes', () => {
  it('are declared in its style, apart from its CSS, and replaced whole', () => {
    const space = emptySpace();
    space.schema.settings.customCss = 'body { margin: 0 }';

    expect(upsertKeyframes(space, env, spin)).toMatchObject({
      created: 1,
      staleResources: ['plitzi://keyframes/main']
    });
    expect(upsertKeyframes(space, env, { ...spin, frames: { to: { opacity: 0 } } }).updated).toBe(1);
    expect(keyframesToAI(space.style, space.schema.settings.customCss)).toEqual({
      declared: { 'rl-spin': { to: { opacity: 0 } } },
      handWrittenInCustomCss: []
    });
    expect(space.schema.settings.customCss).toBe('body { margin: 0 }');
  });

  it('are checked as authoring checks them: name, offsets, every property', () => {
    const space = emptySpace();
    const refused = (op: UpsertKeyframes) => upsertKeyframes(space, env, op).errors?.[0]?.message ?? '';

    expect(refused({ ...spin, name: 'plitzi-spin' })).toContain('plitzi-');
    expect(refused({ ...spin, frames: { halfway: { opacity: 1 } } })).toContain('not an offset');
    expect(refused({ ...spin, frames: { to: { 'no-such-thing': 1 } } })).toContain("Plitzi's style vocabulary");
    expect(refused({ ...spin, frames: { to: { background: 'var(--x)' } } })).toMatch(/^`background: var\(--x\)`/);
    expect(space.style.keyframes).toBeUndefined();
  });

  it('are removed by name, and a name it does not have is said with the ones it has', () => {
    const space = emptySpace();
    upsertKeyframes(space, env, spin);

    expect(deleteKeyframes(space, env, { type: 'deleteKeyframes', name: 'rl-fall' }).errors?.[0]?.hint).toContain(
      '"rl-spin"'
    );
    expect(deleteKeyframes(space, env, { type: 'deleteKeyframes', name: 'rl-spin' }).deleted).toBe(1);
    expect(space.style.keyframes).toEqual({});
  });

  it('are not touched when the space’s CSS is written again, and are no part of its settings', () => {
    const space = emptySpace();
    upsertKeyframes(space, env, spin);
    patchSettings(space, env, { type: 'patchSettings', customCss: '.x { color: red }' });

    expect(space.style.keyframes).toEqual({ 'rl-spin': spin.frames });
    expect(Object.keys(settingsToAI(space.schema))).not.toContain('keyframes');
  });

  // Branches carry the style: keyframes are saved with it, on the draft and on a branch alike.
  it('are saved with the style, on a branch too', () => {
    const draft = applyOperations(emptySpace(), env, [spin]);
    const branch = applyOperations(emptySpace(), branchEnv, [spin]);

    expect([draft.changedSchema, draft.changedStyle]).toEqual([false, true]);
    expect([branch.errors, branch.changedStyle]).toEqual([[], true]);
  });

  // Written by hand under the same name, it was the one the page played: it leaves the CSS, which is the draft's.
  it('take the place of one written by hand under their name — on the draft, never on a branch', () => {
    const handWritten = () => {
      const space = emptySpace();
      space.schema.settings.customCss =
        '@keyframes rl-spin { to { opacity: 0 } }\n\n@keyframes rl-fall { to { top: 0 } }';

      return space;
    };

    const space = handWritten();
    const taken = applyOperations(space, env, [spin, { type: 'deleteKeyframes', name: 'rl-fall' }]);

    expect([taken.changedSchema, taken.changedStyle]).toEqual([true, true]);
    expect(space.style.keyframes).toEqual({ 'rl-spin': spin.frames });
    expect(space.schema.settings.customCss).toBe('');

    const onBranch = handWritten();
    const refused = applyOperations(onBranch, branchEnv, [spin]);

    expect(refused.errors.map(error => error.code)).toEqual(['not-on-a-branch']);
    expect(onBranch.style.keyframes).toBeUndefined();
  });
});
