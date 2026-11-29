import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import TenantPicker from './TenantPicker';

import type { UrlTest } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ webId: 7 }) }));

const setUrlTest = vi.fn();
const LOLA = { id: 't1', slug: 'lola', name: 'Lola Nails', status: 'active', brand: { primary: '#be185d' } };

const serving = (tenants: unknown) => {
  vi.mocked(useBuilderStore).mockImplementation(((paths: unknown) =>
    paths === 'urlTest'
      ? [undefined, setUrlTest]
      : [[undefined, tenants === undefined ? undefined : { brand: {} }]]) as unknown as typeof useBuilderStore);
  vi.mocked(useGraphQL).mockReturnValue({
    data: tenants === undefined ? undefined : [LOLA],
    isLoading: false
  } as unknown as ReturnType<typeof useGraphQL>);
};

/** What the last change made of a URL being tried with nothing else in it. */
const tried = (): UrlTest | undefined => {
  const update = setUrlTest.mock.lastCall?.[0] as ((current: UrlTest | undefined) => UrlTest) | undefined;

  return update?.(undefined);
};

beforeEach(() => {
  setUrlTest.mockReset();
});

describe('TenantPicker — which business the canvas is tried as', () => {
  it('lists the draft’s businesses served, and tries the canvas as the one picked', () => {
    serving([LOLA]);
    render(<TenantPicker />);

    expect(vi.mocked(useGraphQL).mock.lastCall?.[2]).toEqual({ environment: 'main', status: 'active', limit: 100 });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 't1' } });
    expect(tried()?.tenant).toEqual({ id: 't1', slug: 'lola', name: 'Lola Nails', brand: { primary: '#be185d' } });

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } });
    expect(tried()).toEqual({ routeParams: {}, queryParams: {}, hostname: '' });
  });

  it('is not there, and asks for nothing, in a space that serves no businesses', () => {
    serving(undefined);
    const { container } = render(<TenantPicker />);

    expect(container.innerHTML).toBe('');
    expect(vi.mocked(useGraphQL).mock.lastCall?.[0]).toBeNull();
  });

  it('says, where a business’s pages are listed, the business they are drawn as — never none', () => {
    serving([LOLA]);
    render(<TenantPicker compact />);

    expect(screen.getByRole('combobox')).toHaveProperty('value', 't1');
    expect(screen.queryByRole('option', { name: /None/ })).toBeNull();
  });
});
