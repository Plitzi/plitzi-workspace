import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import StoreChoice from './StoreChoice';

import type { StoreValue } from './StoreChoice';

const locked = vi.hoisted(() => ({ value: undefined as undefined | { label: string; requires?: string } }));

vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ default: () => ({ locked: () => locked.value }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: (_name: string, pick: (result: unknown) => unknown) => ({
    data: pick({
      SpaceCredentials: {
        edges: [
          { identifier: 'shop-db', name: 'Shop database', provider: 'custom', database: 'mysql' },
          { identifier: 'cms-token', name: 'CMS token', provider: 'custom', database: null },
          { identifier: 'mail', name: 'Mail', provider: 'smtp', database: null }
        ]
      }
    })
  })
}));

const PLATFORM: StoreValue = { store: 'platform', credential: null };

describe('StoreChoice — where a space keeps its businesses or its accounts', () => {
  it('offers the credentials that name a database, and picks the first when the database is chosen', () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <StoreChoice what="businesses" kept={PLATFORM} value={PLATFORM} onChange={onChange} />
    );
    fireEvent.change(container.querySelector('select[name="businesses-store"]') ?? document.body, {
      target: { value: 'database' }
    });

    expect(onChange).toHaveBeenCalledWith({ store: 'database', credential: 'shop-db' });
    rerender(
      <StoreChoice
        what="businesses"
        kept={PLATFORM}
        value={{ store: 'database', credential: 'shop-db' }}
        onChange={onChange}
      />
    );
    const offered = [...container.querySelectorAll('select[name="businesses-credential"] option')].map(
      option => option.textContent
    );
    expect(offered).toEqual(["Pick one of the space's database credentials", 'Shop database (mysql)']);
    // Leaving where they are now moves them: said before anybody saves.
    expect(screen.getByText(/Saving moves every one of its businesses there/)).toBeTruthy();
  });

  it('keeps the database out of reach below the plan that includes it, saying which plan does', () => {
    locked.value = { label: 'Keeping tenants and accounts in the space’s own database', requires: 'Growth' };
    const { container } = render(<StoreChoice what="accounts" kept={PLATFORM} value={PLATFORM} onChange={vi.fn()} />);

    expect(container.querySelector<HTMLOptionElement>('option[value="database"]')?.disabled).toBe(true);
    expect(screen.getByText(/is included in the Growth plan and above/)).toBeTruthy();
    locked.value = undefined;
  });
});
