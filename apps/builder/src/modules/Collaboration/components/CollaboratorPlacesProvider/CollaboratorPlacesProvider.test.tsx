import { act, render } from '@testing-library/react';
import { use } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NetworkContext } from '@plitzi/sdk-shared/network/react';
import { RTEvent } from '@plitzi/sdk-shared/websockets';
import AppContext from '@pmodules/App/AppContext';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';
import WorkingPlaceContext from '@pmodules/App/WorkingPlaceContext';
import CollaboratorPlacesContext from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import CommentsContext from '@pmodules/Comments/CommentsContext';
import BuilderSubscriptionsContext from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

import CollaboratorPlacesProvider from './CollaboratorPlacesProvider';

import type { NetworkContextValue } from '@plitzi/sdk-shared/network/react';
import type { AppContextValue } from '@pmodules/App/AppContext';
import type { CollaboratorPlacesContextValue } from '@pmodules/Collaboration/contexts/CollaboratorPlacesContext';
import type { CommentsContextValue } from '@pmodules/Comments/CommentsContext';
import type { BuilderSubscriptionsContextValue } from '@pmodules/Network/contexts/BuilderSubscriptionsContext';

const store = vi.hoisted((): { state: Record<string, unknown>; render: () => void } => ({
  state: {},
  render: () => undefined
}));
vi.mock('@plitzi/sdk-shared/store', async () => {
  const { useReducer } = await import('react');

  return {
    useBuilderStoreGetter: (key: string) => () => store.state[key],
    // The store as a hook reads it: re-rendered when the test's setter writes.
    useBuilderStore: (key: string) => {
      const [, rerender] = useReducer((count: number) => count + 1, 0);
      store.render = rerender;

      return [store.state[key]];
    },
    useBuilderStoreSetter: () => (key: string, value: unknown) => {
      store.state[key] = value;
      store.render();
    }
  };
});

const kept = vi.hoisted(
  (): {
    acrossPages: boolean;
    followAgents: boolean;
    activeLeft: string[];
    openSketch: string;
    sketchesOpened: string[];
  } => ({
    acrossPages: true,
    followAgents: true,
    activeLeft: [],
    openSketch: '',
    sketchesOpened: []
  })
);
vi.mock('@plitzi/plitzi-ui/hooks/useStorage', async () => {
  const { useState } = await import('react');
  const useStorage = (key: string) => {
    const [value, setValue] = useState<unknown>(
      key.endsWith('popupsActive.left')
        ? kept.activeLeft
        : key.endsWith('followAgents')
          ? kept.followAgents
          : key.endsWith('sketches.open')
            ? kept.openSketch
            : kept.acrossPages
    );
    // The sketch the Sketches view is told to show: what following into one writes.
    const set = (next: unknown) => {
      if (key.endsWith('sketches.open') && typeof next === 'string') {
        kept.sketchesOpened.push(next);
      }

      setValue(next);
    };

    return [value, set];
  };

  return { default: useStorage };
});

const addToast = vi.hoisted(() => vi.fn());
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@pmodules/Collaboration/components/FollowingBar', () => ({ default: () => null }));

/** What the person's role lets them open. */
const allowed = vi.hoisted((): { may: (permission: string) => boolean } => ({ may: () => true }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ useSpaceAccess: () => allowed }));

type Listener = (payload: unknown) => void;
const listeners = new Map<RTEvent, Listener>();
const subscriptions = {
  supportRealTime: true,
  subscriptionsRegisterCallback: (type: RTEvent, callback: Listener) => listeners.set(type, callback),
  subscriptionsUnregisterCallback: (type: RTEvent) => listeners.delete(type)
} as unknown as BuilderSubscriptionsContextValue;

const navigate = vi.fn();
const ana = { instanceId: 'ana', color: '#f00', user: { firstName: 'Ana', surName: 'Ruiz' } };
const claude = {
  instanceId: 'agent-4',
  color: '#0a0',
  agent: { for: 'me' },
  // An agent's user is the member it acts for: this builder's own.
  user: { id: 7, firstName: 'Claude', surName: '' }
};

/** Someone leaves: the collaborators the store holds, without them. */
const leave = (instanceId: string) =>
  act(() => {
    store.state['collaboration.collaborators'] = (
      store.state['collaboration.collaborators'] as { instanceId: string }[]
    ).filter(each => each.instanceId !== instanceId);
    store.render();
  });

/** Someone joins: the collaborators the store holds, written as the network provider writes them. */
const join = (collaborator: Record<string, unknown>) =>
  act(() => {
    store.state['collaboration.collaborators'] = [
      ...(store.state['collaboration.collaborators'] as unknown[]),
      collaborator
    ];
    store.render();
  });

let places: CollaboratorPlacesContextValue;
const Probe = () => {
  places = use(CollaboratorPlacesContext);

  return null;
};

const followZoom = vi.fn();
const openPanel = vi.fn();
/** The space's events the builder is told, by name: what an agent's write on a sketch arrives as. */
const spaceEvents = new Map<string, (data: unknown) => void>();
const network = {
  subscriptionManager: {
    subscribe: (event: string, handler: (data: unknown) => void) => {
      spaceEvents.set(event, handler);

      return () => spaceEvents.delete(event);
    }
  }
} as unknown as NetworkContextValue; // The space's events alone: what following reads of the network.
const go = vi.fn();
const viewing = { viewerId: 7 as number | null };
const tree = (followAfterMove?: string) => (
  <CommentsContext value={{ viewerId: viewing.viewerId } as unknown as CommentsContextValue}>
    <AppContext value={{ zoom: 1, followZoom } as unknown as AppContextValue}>
      <WorkingPlaceContext
        value={{
          go,
          reload: vi.fn(),
          onLeave: () => () => undefined,
          ...(followAfterMove === undefined ? {} : { follow: followAfterMove })
        }}
      >
        <NetworkContext value={network}>
          <SidebarPanelContext value={{ openPanel }}>
            <BuilderSubscriptionsContext value={subscriptions}>
              <CollaboratorPlacesProvider>
                <Probe />
              </CollaboratorPlacesProvider>
            </BuilderSubscriptionsContext>
          </SidebarPanelContext>
        </NetworkContext>
      </WorkingPlaceContext>
    </AppContext>
  </CommentsContext>
);
const mount = (followAfterMove?: string) => render(tree(followAfterMove));

const deliver = (type: RTEvent, payload: Record<string, unknown>) =>
  act(() => listeners.get(type)?.({ instanceId: 'ana', ...payload }));

const moveOn = (rootId: string) =>
  deliver(RTEvent.MOUSE, { action: 'mouseMove', rootId, anchorId: 'team', x: 0.5, y: 0.5, dx: 0, dy: 0 });

beforeEach(() => {
  viewing.viewerId = 7;
  listeners.clear();
  navigate.mockClear();
  openPanel.mockClear();
  go.mockClear();
  spaceEvents.clear();
  kept.openSketch = '';
  kept.sketchesOpened = [];
  followZoom.mockClear();
  addToast.mockClear();
  kept.acrossPages = true;
  kept.followAgents = true;
  kept.activeLeft = [];
  allowed.may = () => true;
  store.state = {
    'collaboration.collaborators': [ana],
    'collaboration.following': undefined,
    'navigation.currentPageId': 'home',
    'navigation.navigate': navigate,
    schema: {
      pages: ['home', 'about', 'pricing'],
      flat: { 'main-layout': { id: 'main-layout', definition: { label: 'Main layout' } } }
    }
  };
});

describe('CollaboratorPlacesProvider', () => {
  it('looks at who it follows at their zoom, as they change it — and at its own when it follows nobody', () => {
    mount();
    deliver(RTEvent.MOUSE, {
      action: 'mouseMove',
      rootId: 'home',
      anchorId: 'team',
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      zoom: 0.5
    });

    expect(followZoom).not.toHaveBeenCalled();

    act(() => places.follow('ana'));
    deliver(RTEvent.MOUSE, {
      action: 'mouseMove',
      rootId: 'home',
      anchorId: 'team',
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      zoom: 0.5
    });

    expect(followZoom).toHaveBeenCalledWith(0.5);
  });

  it('follows a collaborator: opens the page they have open and asks the canvas to show them on it', () => {
    mount();
    moveOn('about');

    act(() => places.follow('ana'));

    expect(places.following).toBe('ana');
    expect(navigate).toHaveBeenCalledWith('about');
    expect(places.asked).toBe('ana');
    expect(places.placeOf('ana')?.mouse).toMatchObject({ anchorId: 'team' });

    act(() => places.shown('ana'));

    expect(places.asked).toBeUndefined();
  });

  it('stops following when pressed again, and on Escape', () => {
    mount();

    act(() => places.follow('ana'));
    act(() => places.follow('ana'));

    expect(places.following).toBeUndefined();

    act(() => places.follow('ana'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(places.following).toBeUndefined();
  });

  // An agent between changes is nowhere yet: followed all the same, the canvas goes with its next one.
  it('follows a collaborator not seen on any page yet, going nowhere until they are', () => {
    mount();

    act(() => places.follow('ana'));

    expect(places.following).toBe('ana');
    expect(navigate).not.toHaveBeenCalled();
    expect(addToast).not.toHaveBeenCalled();
  });

  it('goes with the followed collaborator onto the pages they open', () => {
    mount();
    act(() => places.follow('ana'));

    moveOn('pricing');

    expect(navigate).toHaveBeenCalledWith('pricing');
    expect(places.asked).toBe('ana');
  });

  // An agent works on several pages at once: the person may keep to the one they are on.
  it('stays on the page open while they work on another, when the person keeps it so', () => {
    kept.acrossPages = false;
    mount();
    act(() => places.follow('ana'));

    moveOn('pricing');

    expect(navigate).not.toHaveBeenCalled();
  });

  // An agent turning a sketch page into the space's was followed in the sketch while it wrote the page: a builder in a
  // sketch draws no canvas, so a place on a page says the followed one left the sketch — and the sketch is left too.
  it('leaves a sketch for the page the followed collaborator went to work on', () => {
    kept.activeLeft = ['sketches'];
    mount();

    act(() => places.follow('ana'));
    moveOn('pricing');

    expect(openPanel).toHaveBeenCalledWith('pages');
    expect(navigate).toHaveBeenCalledWith('pricing');
  });

  // The other way: the followed one went to work on a sketch — an agent writing on one, a person drawing in it.
  it('opens the sketch an agent followed writes on, from the canvas', () => {
    mount();
    // Followed as it joins: what the person keeps by default.
    join(claude);
    expect(places.following).toBe('agent-4');

    act(() => spaceEvents.get('SPACE_SKETCH_UPDATED')?.({ sketch: { id: 's1' }, by: { instanceId: 'agent-4' } }));

    expect(kept.sketchesOpened).toEqual(['s1']);
    expect(openPanel).toHaveBeenCalledWith('sketches');
  });

  it('goes into the sketch a person followed draws in, and to another one they go to from there', () => {
    mount();
    act(() => places.follow('ana'));

    deliver(RTEvent.SKETCH, { action: 'pointer', sketchId: 's1', x: 1, y: 1 });

    expect(kept.sketchesOpened).toEqual(['s1']);
    expect(openPanel).toHaveBeenCalledWith('sketches');
  });

  it('never opens a sketch for someone it does not follow, nor for one leaving it', () => {
    mount();
    deliver(RTEvent.SKETCH, { action: 'pointer', sketchId: 's1', x: 1, y: 1 });
    act(() => places.follow('ana'));
    deliver(RTEvent.SKETCH, { action: 'leave', sketchId: 's1' });
    act(() => spaceEvents.get('SPACE_SKETCH_UPDATED')?.({ sketch: { id: 's2' } }));

    expect(kept.sketchesOpened).toEqual([]);
    expect(openPanel).not.toHaveBeenCalled();
  });

  const wrote = (area: string, instanceId = 'agent-4') =>
    act(() => spaceEvents.get('SPACE_AREA_UPDATED')?.({ area, by: { instanceId } }));

  // The canvas was all the follow knew: an agent filling the space's data was watched on a page that never moved.
  it('opens the panel of what an agent followed writes, and goes back to the canvas as it works there again', () => {
    mount();
    join(claude);

    wrote('data');
    expect(openPanel).toHaveBeenLastCalledWith('server', { section: 'data' });

    deliver(RTEvent.ELEMENT, { action: 'selected', rootId: 'home', id: 'hero', instanceId: 'agent-4' });
    expect(openPanel).toHaveBeenLastCalledWith('pages');

    // On the canvas already: its next change there opens nothing.
    openPanel.mockClear();
    deliver(RTEvent.ELEMENT, { action: 'selected', rootId: 'home', id: 'team', instanceId: 'agent-4' });
    expect(openPanel).not.toHaveBeenCalled();
  });

  it('opens the files as an agent followed uploads one, beside the canvas it is still on', () => {
    mount();
    join(claude);

    wrote('resources');
    expect(openPanel).toHaveBeenLastCalledWith('assets', { section: 'files' });

    deliver(RTEvent.ELEMENT, { action: 'selected', rootId: 'home', id: 'hero', instanceId: 'agent-4' });
    expect(openPanel).toHaveBeenCalledTimes(1);
  });

  it('opens nothing for what someone else writes, nor a panel the person may not open', () => {
    mount();
    join(claude);
    wrote('data', 'ana');

    allowed.may = permission => permission !== 'spaceManage';
    act(() => store.render());
    wrote('credentials');

    expect(openPanel).not.toHaveBeenCalled();
  });

  // Followed in the draft, an agent gone to work on a branch was gone, and the builder stopped following it.
  it('goes with whom it follows into the branch they moved to, in place, following them on there', () => {
    mount();
    act(() => places.follow('ana'));

    act(() =>
      listeners.get(RTEvent.COLLABORATOR_DISCONNECTED)?.({
        ...ana,
        movedTo: { environment: 'main', branch: 'spring-menu' }
      })
    );

    expect(go).toHaveBeenCalledWith(expect.stringContaining('branch=spring-menu'), { follow: 'ana' });
    expect(places.following).toBe('ana');
  });

  it('follows on, drawn again where whom it followed went', () => {
    mount('ana');

    expect(places.following).toBe('ana');
  });

  it('goes with whom it follows to another environment of the space', () => {
    mount();
    act(() => places.follow('ana'));

    act(() => listeners.get(RTEvent.COLLABORATOR_DISCONNECTED)?.({ ...ana, movedTo: { environment: 'staging' } }));

    expect(go).toHaveBeenCalledWith(expect.stringContaining('environment=staging'), { follow: 'ana' });
  });

  it('stops following whom it follows when they leave for nowhere it can go', () => {
    mount();
    act(() => places.follow('ana'));

    act(() => listeners.get(RTEvent.COLLABORATOR_DISCONNECTED)?.(ana));

    expect(go).not.toHaveBeenCalled();
    expect(places.following).toBeUndefined();
  });

  it('stays in a sketch while it follows nobody, or nobody on a page', () => {
    kept.activeLeft = ['sketches'];
    mount();

    moveOn('pricing');
    act(() => places.follow('ana'));

    expect(openPanel).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('never moves the canvas after a collaborator nobody follows', () => {
    mount();

    moveOn('pricing');

    expect(navigate).not.toHaveBeenCalled();
  });

  // Opening a page clears the selection, and that is published: they are found there without a cursor.
  it('knows the page a collaborator went to from their selection cleared', () => {
    mount();
    deliver(RTEvent.ELEMENT, { action: 'selected', rootId: 'about' });

    act(() => places.follow('ana'));

    expect(navigate).toHaveBeenCalledWith('about');
  });

  it('says where a collaborator is when it is not a page to open', () => {
    mount();
    deliver(RTEvent.MOUSE, { action: 'mouseEnter', rootId: 'main-layout' });

    act(() => places.follow('ana'));

    expect(navigate).not.toHaveBeenCalled();
    expect(places.asked).toBeUndefined();
    expect(addToast).toHaveBeenCalledWith(
      'Ana Ruiz is editing Main layout, which is not a page. Open it to see them there',
      expect.anything()
    );
  });

  it('forgets where a collaborator was once they leave, and stops following them', () => {
    mount();
    deliver(RTEvent.ELEMENT, { action: 'selected', rootId: 'about', id: 'team' });
    act(() => places.follow('ana'));
    deliver(RTEvent.COLLABORATOR_DISCONNECTED, {});

    expect(places.placeOf('ana')).toBeUndefined();
    expect(places.following).toBeUndefined();
  });

  describe('an agent joining', () => {
    it('is followed at once', () => {
      mount();

      join(claude);

      expect(places.following).toBe('agent-4');
    });

    it('never takes the place of whom the person follows already', () => {
      mount();
      act(() => places.follow('ana'));

      join(claude);

      expect(places.following).toBe('ana');
    });

    it('is not followed again once the person stopped following it', () => {
      mount();
      join(claude);
      act(() => places.unfollow());

      join({ ...ana, instanceId: 'luis' });

      expect(places.following).toBeUndefined();
    });

    // An agent comes back under the same instanceId: having left, its return is a join like the first.
    it('is followed again when it comes back after leaving', () => {
      mount();
      join(claude);
      act(() => places.unfollow());
      leave('agent-4');

      join(claude);

      expect(places.following).toBe('agent-4');
    });

    // With several people and their agents on a space, the canvas went after each agent that joined, whoever's.
    it('is followed only when it is the person’s own — another member’s never is', () => {
      mount();

      join({
        ...claude,
        instanceId: 'agent-9',
        agent: { for: 'bo' },
        user: { id: 9, firstName: 'Claude', surName: '' }
      });

      expect(places.following).toBeUndefined();
    });

    it('is followed once the builder knows who it is open for, having joined before', () => {
      viewing.viewerId = null;
      const view = mount();
      join(claude);
      expect(places.following).toBeUndefined();

      viewing.viewerId = 7;
      act(() => {
        view.rerender(tree());
      });

      expect(places.following).toBe('agent-4');
    });

    it('is left alone when the person chose so, as a person joining always is', () => {
      kept.followAgents = false;
      mount();

      join(claude);
      join({ ...ana, instanceId: 'luis' });

      expect(places.following).toBeUndefined();
    });
  });
});
