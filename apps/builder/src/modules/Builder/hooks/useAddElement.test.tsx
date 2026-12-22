import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';

import useAddElement from './useAddElement';

import type { ComponentProps, ReactNode } from 'react';

const state = vi.hoisted(() => ({ selected: undefined as string | undefined, may: true }));
const addToast = vi.hoisted(() => vi.fn());
const show = vi.hoisted(() => vi.fn());
const flat = {
  home: { id: 'home', attributes: {}, definition: { type: 'page', rootId: 'home', label: 'Home', items: [] } }
};
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStoreGetter: () => [() => flat, () => state.selected] }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => state.may, access: { label: 'Reader' } })
}));
vi.mock('../helpers/showOnCanvas', () => ({ showOnCanvas: show }));

const definition = (type: string, label: string, items?: string[]) => ({
  attributes: { content: label },
  definition: { type, label, styleSelectors: { base: '' }, ...(items ? { items } : {}) }
});
const definitions = {
  current: {
    page: definition('page', 'Page', []),
    heading: definition('heading', 'Heading'),
    variants: definition('variants', 'A/B test', []),
    variantItem: definition('variantItem', 'Variant', [])
  }
} as unknown;

const mount = (taken: boolean) => {
  const drop = vi.fn<(...dropped: unknown[]) => boolean>(() => {
    state.selected = taken ? 'heading-1' : state.selected;

    return taken;
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ComponentContext value={{ componentDefinitions: definitions } as ComponentProps<typeof ComponentContext>['value']}>
      <BuilderContext
        value={
          { baseContext: { baseElementId: 'home' }, builderDropElement: drop } as unknown as ComponentProps<
            typeof BuilderContext
          >['value']
        }
      >
        {children}
      </BuilderContext>
    </ComponentContext>
  );
  const { result } = renderHook(() => useAddElement(), { wrapper });

  return { drop, add: (type: string) => act(() => void result.current({ type })) };
};

beforeEach(() => {
  vi.clearAllMocks();
  state.selected = undefined;
  state.may = true;
});

describe('useAddElement', () => {
  it('adds it as a drop does, and brings it into view', () => {
    const { add, drop } = mount(true);
    add('heading');

    expect(drop).toHaveBeenCalledTimes(1);
    expect(drop.mock.calls[0].slice(2)).toEqual(['inside', 'home', 'home']);
    expect(show).toHaveBeenCalledWith('home', 'heading-1');
    expect(addToast).not.toHaveBeenCalled();
  });

  it('says why when it cannot: the place, the element it is part of, or the role', () => {
    mount(false).add('heading');
    expect(addToast).toHaveBeenLastCalledWith(
      'Heading cannot go here. Select another element and try again.',
      expect.anything()
    );

    const part = mount(true);
    part.add('variantItem');
    expect(part.drop).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenLastCalledWith(
      'Variant only works inside A/B test. Select one first, then add it.',
      expect.anything()
    );

    state.may = false;
    mount(true).add('heading');
    expect(addToast).toHaveBeenLastCalledWith('Reader on this space cannot change its design.', expect.anything());
  });
});
