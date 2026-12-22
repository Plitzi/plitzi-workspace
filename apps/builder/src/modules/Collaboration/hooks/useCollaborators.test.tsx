import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RTEvent } from '@plitzi/sdk-shared/websockets';

import useCollaborators from './useCollaborators';

import type { SubscriptionCollaborator } from '@plitzi/sdk-shared';

const addToast = vi.fn();
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStoreSetter: () => vi.fn() }));

const who = (instanceId: string, id: number, agent?: { for: string }): SubscriptionCollaborator => ({
  color: 'red',
  instanceId,
  user: { id, firstName: instanceId, surName: '' },
  ...(agent ? { agent } : {})
});

const setUp = () => {
  const callbacks = new Map<RTEvent, (payload: SubscriptionCollaborator) => void>();
  const { result } = renderHook(() =>
    useCollaborators({
      instanceId: 'mine',
      registerCallback: (type, callback) => {
        // Only the two events a collaborator is the payload of are registered here.
        callbacks.set(type, callback as unknown as (payload: SubscriptionCollaborator) => void);
      },
      unregisterCallback: vi.fn()
    })
  );
  act(() => result.current.resetCollaborators([who('mine', 1)]));

  return (collaborator: SubscriptionCollaborator) =>
    act(() => callbacks.get(RTEvent.COLLABORATOR_CONNECTED)?.(collaborator));
};

beforeEach(() => addToast.mockClear());

describe('who is said to have joined', () => {
  it('is somebody else, or an agent of one’s own — never another tab of one’s own', () => {
    const join = setUp();

    join(who('my-other-tab', 1));
    expect(addToast).not.toHaveBeenCalled();

    join(who('ana', 2));
    expect(addToast).toHaveBeenCalledTimes(1);

    join(who('claude', 1, { for: 'mine' }));
    expect(addToast).toHaveBeenCalledTimes(2);
  });
});
