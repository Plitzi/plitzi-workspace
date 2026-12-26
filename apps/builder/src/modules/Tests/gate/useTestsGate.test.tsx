import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useTestsGate from './useTestsGate';
import { FAILING, PASSING, PLAYING, fakeStandings } from '../tests/fakeStandings';

import type { TestedSubject } from './helpers';

const fake = fakeStandings();
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => fake.network }));

const renderGate = (subject?: TestedSubject, turn = 0) =>
  renderHook((props: { subject?: TestedSubject; turn: number }) => useTestsGate(props.subject, props.turn), {
    initialProps: { turn, ...(subject ? { subject } : {}) }
  });

describe('what a publish or a merge waits for', () => {
  beforeEach(fake.reset);

  it('asks nothing, and holds nothing back, with nothing to go out', () => {
    const { result } = renderGate();

    expect(fake.asked).toEqual([]);
    expect(result.current).toMatchObject({ asking: false, blocked: false, variables: {} });
  });

  it('holds it back while they are asked and played, and lets it go as soon as they are heard to pass', async () => {
    fake.standing = PLAYING;
    const { result } = renderGate({ draft: true, into: 'production' });
    expect(result.current).toMatchObject({ asking: true, blocked: true });

    await waitFor(() => expect(result.current.standing).toEqual(PLAYING));
    expect(fake.asked).toEqual([{ environment: 'main', into: 'production' }]);
    expect(result.current.blocked).toBe(true);

    // Another content's: not what is waited for.
    fake.hear(PASSING, 'another');
    expect(result.current.blocked).toBe(true);

    fake.hear(PASSING);
    expect(result.current).toMatchObject({ blocked: false, variables: {} });
  });

  it('goes on past tests that fail with a reason written, carried only while they do', async () => {
    fake.standing = FAILING;
    const { result } = renderGate({ environment: 'production', revision: 3 });
    await waitFor(() => expect(result.current.standing).toEqual(FAILING));
    expect(result.current.blocked).toBe(true);

    act(() => result.current.onDespite('   '));
    expect(result.current).toMatchObject({ blocked: true, variables: {} });

    act(() => result.current.onDespite(' The client knows '));
    expect(result.current).toMatchObject({ blocked: false, variables: { despiteTests: 'The client knows' } });

    fake.standing = PASSING;
    act(() => result.current.playAgain());
    await waitFor(() => expect(result.current.standing).toEqual(PASSING));
    expect(fake.asked.at(-1)).toEqual({ environment: 'production', revision: 3, again: true });
    expect(result.current.variables).toEqual({});
  });

  it('asks once for the same thing however often it is drawn, and again as it changes', async () => {
    const { result, rerender } = renderGate({ branch: 'menu' });
    await waitFor(() => expect(result.current.asking).toBe(false));
    rerender({ subject: { branch: 'menu' }, turn: 0 });
    expect(fake.asked).toEqual([{ environment: 'main', branch: 'menu' }]);

    rerender({ subject: { branch: 'menu' }, turn: 1 });
    await waitFor(() => expect(fake.asked).toHaveLength(2));
    rerender({ subject: { environment: 'staging', revision: 1 }, turn: 1 });
    expect(result.current.asking).toBe(true);
    await waitFor(() => expect(fake.asked).toHaveLength(3));
  });

  // The platform holds back what it must all the same: a tab that could not read them stops nobody.
  it('holds nothing back when the platform could not say', async () => {
    const answered = vi.spyOn(fake.network, 'mutate').mockResolvedValue({ error: new Error('Network down') });
    const { result } = renderGate({ draft: true });

    await waitFor(() => expect(result.current.asking).toBe(false));
    expect(result.current.blocked).toBe(false);
    expect(result.current.standing).toBeUndefined();
    answered.mockRestore();
  });
});
