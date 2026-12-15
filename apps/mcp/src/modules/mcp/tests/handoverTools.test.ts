import { describe, expect, it, vi } from 'vitest';

import { buildSpace } from './helpers';
import { decisionsTool, deliveriesTool, reviewsTool } from '../tools/handover';

import type { ToolContext } from '../tools/shared/tool';

/** A context with the space's reviews and deliveries wired as a deployment would, each call seen. */
const contextWith = (wired: Pick<ToolContext, 'reviews' | 'deliveries' | 'decisions'> = {}): ToolContext =>
  ({ space: buildSpace(), ...wired }) as unknown as ToolContext; // only what the tools read

describe('plitzi_reviews', () => {
  it('reads the reviews, filtered as asked, and asks one — never giving a verdict', async () => {
    const reviews = {
      list: vi.fn(() => Promise.resolve([])),
      request: vi.fn(() => Promise.resolve({ done: false as const, reason: 'Ana may not approve this space' }))
    };
    const ctx = contextWith({ reviews });

    expect(await reviewsTool.execute({ status: 'changes-requested' }, ctx)).toEqual({ reviews: [] });
    expect(reviews.list).toHaveBeenCalledWith({ status: 'changes-requested' });

    await reviewsTool.execute(
      { action: 'request', branch: 'spring-menu', reviewers: ['ana'], note: 'The menu is in' },
      ctx
    );
    expect(reviews.request).toHaveBeenCalledWith({
      place: { environment: 'main', branch: 'spring-menu' },
      reviewers: ['ana'],
      note: 'The menu is in'
    });
    expect(Object.keys(reviewsTool.inputShape)).not.toContain('verdict');
  });

  // A branch is made from main, never an environment of its own: named apart, and read back apart.
  it('names a branch apart from its environment, asked and answered', async () => {
    const review = { id: 'r1', environment: 'main', branch: 'spring-menu', revision: 3, status: 'open' };
    const reviews = { list: vi.fn(() => Promise.resolve([review])), request: vi.fn() };
    const ctx = contextWith({ reviews } as unknown as Pick<ToolContext, 'reviews'>); // a review's other fields unread

    expect(await reviewsTool.execute({ branch: 'spring-menu' }, ctx)).toEqual({ reviews: [review] });
    expect(reviews.list).toHaveBeenCalledWith({ place: { environment: 'main', branch: 'spring-menu' } });
    expect(await reviewsTool.execute({ environment: 'branch:spring-menu' }, ctx)).toEqual({
      done: false,
      reason: 'A branch is not an environment: name it apart — { environment: "main", branch: "spring-menu" }.'
    });
    expect(await reviewsTool.execute({ environment: 'production', branch: 'spring-menu' }, ctx)).toMatchObject({
      done: false
    });
  });

  it('asks for the environment of a request, and says when the deployment keeps no reviews', async () => {
    expect(
      await reviewsTool.execute({ action: 'request' }, contextWith({ reviews: { list: vi.fn(), request: vi.fn() } }))
    ).toMatchObject({ done: false, reason: expect.stringContaining('environment') as unknown });
    expect(await reviewsTool.execute({}, contextWith())).toMatchObject({ done: false });
  });
});

describe('plitzi_deliveries', () => {
  const wired = () => ({
    list: vi.fn(() => Promise.resolve([])),
    notes: vi.fn(() => Promise.resolve({ notes: 'New pages: Menu.' })),
    write: vi.fn(() => Promise.resolve({ done: true as const, notes: { notes: 'Spring is here.' } }))
  });

  it('lists the deliveries, reads a snapshot’s notes and writes them for the person', async () => {
    const deliveries = wired();
    const ctx = contextWith({ deliveries });

    expect(await deliveriesTool.execute({}, ctx)).toEqual({ deliveries: [] });
    expect(await deliveriesTool.execute({ environment: 'production', revision: 4 }, ctx)).toEqual({
      notes: 'New pages: Menu.'
    });
    await deliveriesTool.execute({ environment: 'production', revision: 4, notes: 'Spring is here.' }, ctx);
    expect(deliveries.write).toHaveBeenCalledWith({ environment: 'production', revision: 4, notes: 'Spring is here.' });
  });

  it('writes notes only for a snapshot named', async () => {
    const deliveries = wired();

    expect(await deliveriesTool.execute({ notes: 'Spring is here.' }, contextWith({ deliveries }))).toMatchObject({
      done: false
    });
    expect(deliveries.write).not.toHaveBeenCalled();
  });
});

describe('plitzi_decisions', () => {
  const wired = () => ({
    list: vi.fn(() => Promise.resolve([])),
    write: vi.fn(() =>
      Promise.resolve({
        done: true as const,
        note: { id: 'd1', title: 'One font', body: 'Inter only.', by: { userId: 1, name: 'ana' }, at: 1 }
      })
    )
  });

  it('lists the decisions, and writes one for the person — what it is about included', async () => {
    const decisions = wired();
    const ctx = contextWith({ decisions });

    expect(await decisionsTool.execute({}, ctx)).toEqual({ decisions: [] });
    await decisionsTool.execute({ title: 'One font', body: 'Inter only.', pageId: 'home' }, ctx);
    expect(decisions.write).toHaveBeenCalledWith({ title: 'One font', body: 'Inter only.', about: { pageId: 'home' } });
    await decisionsTool.execute({ id: 'd1', title: 'One font', body: 'Inter, and its italic.' }, ctx);
    expect(decisions.write).toHaveBeenLastCalledWith({ id: 'd1', title: 'One font', body: 'Inter, and its italic.' });
    expect(Object.keys(decisionsTool.inputShape)).not.toContain('remove');
  });

  it('asks for both the title and the why, and says when the deployment keeps none', async () => {
    const decisions = wired();
    const ctx = contextWith({ decisions });

    expect(await decisionsTool.execute({ title: 'One font' }, ctx)).toMatchObject({
      done: false,
      reason: expect.stringContaining('`body`') as unknown
    });
    expect(await decisionsTool.execute({ id: 'd1' }, ctx)).toMatchObject({ done: false });
    expect(decisions.write).not.toHaveBeenCalled();
    expect(await decisionsTool.execute({}, contextWith())).toMatchObject({ done: false });
  });
});
