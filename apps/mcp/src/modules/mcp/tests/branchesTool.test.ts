import { describe, expect, it, vi } from 'vitest';

import { buildSpace } from './helpers';
import { branchesTool } from '../tools/branches';

import type { ToolContext } from '../tools/shared/tool';
import type { BranchSummary } from '@plitzi/sdk-shared/branches';

const SPRING: BranchSummary = {
  name: 'spring-menu',
  environment: 'main',
  createdBy: { userId: 4, name: 'ana' },
  createdAt: 1_765_000_000_000,
  seq: 3,
  changes: [{ seq: 3, at: 1_765_000_100_000, by: { userId: 4, name: 'ana' }, summary: 'Changed the hero title' }]
};

/** A context with the space's branches wired as a deployment would, each call seen. */
const contextWith = (branches?: ToolContext['branches']): ToolContext =>
  ({ space: buildSpace(), ...(branches ? { branches } : {}) }) as unknown as ToolContext; // only what the tool reads

const wired = () => ({
  list: vi.fn(() => Promise.resolve([SPRING])),
  compare: vi.fn(() =>
    Promise.resolve({
      lines: ['Changed the hero title'],
      conflicts: [],
      overlaps: [],
      approved: false,
      behind: [],
      alreadyInDraft: false,
      inDraft: [],
      breaks: [],
      elements: ['hero'],
      kinds: ['element' as const]
    })
  ),
  create: vi.fn(() => Promise.resolve({ done: true as const, branch: SPRING })),
  update: vi.fn(() => Promise.resolve({ done: true as const, carried: 2 })),
  merge: vi.fn(() =>
    Promise.resolve({
      done: false as const,
      reason: 'The branch "spring-menu" is merged once a review approves it as it is now',
      code: 'not-approved'
    })
  ),
  remove: vi.fn(() => Promise.resolve({ done: true as const }))
});

describe('plitzi_branches', () => {
  it('lists the branches, and compares, makes, updates, merges and removes one as asked', async () => {
    const branches = wired();
    const ctx = contextWith(branches);

    expect(await branchesTool.execute({}, ctx)).toEqual({ branches: [SPRING] });
    expect(await branchesTool.execute({ action: 'compare', name: 'spring-menu' }, ctx)).toMatchObject({
      lines: ['Changed the hero title']
    });
    expect(await branchesTool.execute({ action: 'create', name: 'spring-menu' }, ctx)).toMatchObject({ done: true });
    expect(branches.create).toHaveBeenCalledWith('spring-menu');

    await branchesTool.execute({ action: 'update', name: 'spring-menu', choices: { 'element:hero': 'main' } }, ctx);
    expect(branches.update).toHaveBeenCalledWith('spring-menu', { 'element:hero': 'main' });

    // A merge waits for a review approving the branch: refused as data, in the platform's words.
    expect(await branchesTool.execute({ action: 'merge', name: 'spring-menu', close: false }, ctx)).toMatchObject({
      done: false,
      code: 'not-approved'
    });
    expect(branches.merge).toHaveBeenCalledWith('spring-menu', { close: false });

    // Why the person goes on with its tests not passing, handed over in their words.
    const why = 'The client wants it today';
    await branchesTool.execute({ action: 'merge', name: 'spring-menu', despiteTests: ` ${why} ` }, ctx);
    expect(branches.merge).toHaveBeenLastCalledWith('spring-menu', { close: true, despiteTests: why });

    await branchesTool.execute({ action: 'remove', name: 'spring-menu' }, ctx);
    expect(branches.remove).toHaveBeenCalledWith('spring-menu');
  });

  it('asks for the branch’s name, and says when the deployment keeps no branches', async () => {
    expect(await branchesTool.execute({ action: 'create' }, contextWith(wired()))).toEqual({
      done: false,
      reason: '`create` needs the branch’s `name`'
    });
    expect(await branchesTool.execute({}, contextWith())).toMatchObject({ done: false });
  });
});
