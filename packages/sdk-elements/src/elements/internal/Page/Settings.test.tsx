import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import Settings from './Settings';

const page = (id: string, name: string, slug: string, folder = '') => ({
  id,
  attributes: { name, slug, ...(folder ? { folder } : {}) },
  definition: { rootId: id, label: name, type: 'page', items: [], styleSelectors: { base: '' } }
});

const schema = {
  flat: {
    home: page('home', 'Home', ''),
    billing: page('billing', 'Billing', 'billing'),
    login: page('login', 'Sign in', 'login')
  },
  pages: ['home', 'billing', 'login'],
  pageFolders: []
};

const drawn = (props: Parameters<typeof Settings>[0]) =>
  render(
    <StoreProvider value={{ schema }}>
      <Settings {...props} />
    </StoreProvider>
  );

afterEach(() => localStorage.clear());

/** A section's header, by its title. */
const header = (title: string) => screen.getByText(title, { exact: true });

describe('a page’s settings', () => {
  it('open on the page’s own fields, and say on every closed header what it holds', () => {
    drawn({
      id: 'billing',
      name: 'Billing',
      slug: 'billing',
      accessLevel: 'authenticated',
      unauthorizedBehaviour: 'redirect',
      unauthorizedPageRedirect: 'login',
      documentScroll: 'locked'
    });

    expect(screen.getByText('Page name')).toBeTruthy();
    expect(screen.getByText('Address')).toBeTruthy();
    expect(screen.getByText('Folder')).toBeTruthy();
    expect(screen.getByText('Signed-in visitors · others to Sign in')).toBeTruthy();
    expect(screen.getByText('Locked')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();
    expect(screen.queryByText('Who can open it')).toBeNull();
  });

  // A redesign is the same settings, laid out: every field the form had is one click away.
  it('keeps every field it had, each in its section', () => {
    drawn({ id: 'billing', accessLevel: 'authenticated', unauthorizedBehaviour: 'redirect', seoEnabled: true });

    fireEvent.click(header('Access'));
    fireEvent.click(header('Scroll'));
    fireEvent.click(header('Search & sharing'));
    fireEvent.click(header('Previews'));

    for (const label of [
      'Page enabled',
      'Page name',
      'Address',
      'Folder',
      'Who can open it',
      'Required permissions',
      'What everyone else sees',
      'Which page',
      'Document scroll',
      'SEO enabled',
      'SEO title',
      'SEO description',
      'Robots',
      'Shared as',
      'Share image',
      'Share image description'
    ]) {
      expect(screen.getAllByText(label, { exact: false }).length, label).toBeGreaterThan(0);
    }

    expect(screen.getByText(/show in search results/)).toBeTruthy();
  });
});

describe('who may open a page', () => {
  // "Public" was only for the signed out: chosen for a page meant for anyone, it shut out whoever had signed in.
  it('is said as people say it, and anyone by default', () => {
    drawn({ id: 'billing' });
    fireEvent.click(header('Access'));

    const options = [...screen.getByLabelText<HTMLSelectElement>('Who can open it').options].map(each => each.text);
    expect(options).toEqual(['Anyone', 'Only people who are signed in', 'Only people who are not signed in']);
  });

  it('asks for permissions only of people who are signed in, and drops them when the page is for others', () => {
    const onUpdate = vi.fn();
    drawn({ id: 'billing', access: { permissions: ['seeOffers'] }, onUpdate });
    fireEvent.click(header('Access'));

    const who = screen.getByLabelText<HTMLSelectElement>('Who can open it');
    expect(who.value).toBe('authenticated');
    fireEvent.change(who, { target: { value: 'public' } });
    expect(onUpdate).toHaveBeenCalledWith('accessLevel', 'public');
    expect(onUpdate).toHaveBeenCalledWith('access', '');
  });

  it('asks a page for signed-out visitors for no permission', () => {
    drawn({ id: 'billing', accessLevel: 'public' });
    fireEvent.click(header('Access'));

    expect(screen.queryByText('Required permissions')).toBeNull();
  });

  it('warns of a permission no role gives, where the space gives roles — never where an API of its own says them', () => {
    const access = { permissions: ['seeOffers', 'editMenu'] };
    const roles = { member: ['seeOffers'] };
    const { unmount } = render(
      <StoreProvider value={{ schema: { ...schema, settings: { userProvider: 'server', visitorRoles: roles } } }}>
        <Settings id="billing" access={access} />
      </StoreProvider>
    );
    fireEvent.click(header('Access'));
    expect(screen.getByText(/No role gives editMenu, so nobody/)).toBeTruthy();
    unmount();

    render(
      <StoreProvider value={{ schema: { ...schema, settings: { userProvider: 'basic' } } }}>
        <Settings id="billing" access={access} />
      </StoreProvider>
    );
    expect(screen.queryByText(/No role gives/)).toBeNull();
  });
});

describe('a page’s settings and what the page is', () => {
  const lostPage = { ...page('lost', 'Not found', ''), attributes: { name: 'Not found', pageType: 'notFound' } };
  const closedPage = { ...page('closed', 'Closed', ''), attributes: { name: 'Closed', pageType: 'maintenance' } };
  const withLost = {
    flat: {
      home: page('home', 'Home', ''),
      lost: lostPage,
      closed: closedPage,
      about: page('about', 'About', 'about'),
      guide: page('guide', 'Guide', 'guide', 'docs')
    },
    pages: ['home', 'lost', 'closed', 'about', 'guide'],
    pageFolders: [{ id: 'docs', name: 'Docs', slug: 'docs' }]
  };
  const drawnIn = (props: Parameters<typeof Settings>[0]) =>
    render(
      <StoreProvider value={{ schema: withLost }}>
        <Settings {...props} />
      </StoreProvider>
    );
  const typeField = () => screen.getByDisplayValue('A page, at its own address');

  // One per place: a second would leave the router to pick one of the two.
  it('refuses a second 404 page in the same place, saying which one it is and how to swap them', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'about', name: 'About', slug: 'about', onUpdate });

    fireEvent.change(typeField(), { target: { value: 'notFound' } });

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(/"Not found" is already the 404 page of the space: one per place/)).toBeTruthy();
  });

  it('refuses a second maintenance page, naming the one there is', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'about', name: 'About', slug: 'about', onUpdate });

    fireEvent.change(typeField(), { target: { value: 'maintenance' } });

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(/"Closed" is already the maintenance page: one per space/)).toBeTruthy();
  });

  it('makes a page the 404 page of a folder that has none, its address field gone', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'guide', name: 'Guide', slug: 'guide', folder: 'docs', onUpdate });

    fireEvent.change(typeField(), { target: { value: 'notFound' } });

    expect(onUpdate).toHaveBeenCalledWith('pageType', 'notFound');
  });

  it('says on the 404 page what it is, on its header too, and asks no slug of it', () => {
    drawnIn({ id: 'lost', name: 'Not found', pageType: 'notFound' });

    expect(screen.getAllByText('The 404 page').length).toBeGreaterThan(0);
    expect(screen.getByText(/Every address no other page answers lands here, sent with status 404/)).toBeTruthy();
    expect(screen.queryByText('Address')).toBeNull();
  });

  it('makes the 404 page a page again, at an address of its own', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'lost', name: 'Not found', pageType: 'notFound', onUpdate });

    fireEvent.change(screen.getByDisplayValue('The 404 page'), { target: { value: 'page' } });

    expect(onUpdate).toHaveBeenCalledWith('pageType', '');
    expect(onUpdate).toHaveBeenCalledWith('slug', 'not-found');
  });

  // At each letter, every half-typed address would have been one the page had, and left a redirect.
  it('moves the page once its address is written, never at each letter', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'about', name: 'About', slug: 'about', onUpdate });
    const field = screen.getByLabelText('Address');

    fireEvent.change(field, { target: { value: 'comp' } });
    fireEvent.change(field, { target: { value: 'company//team' } });
    fireEvent.change(field, { target: { value: 'company team' } });
    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByText(/Press Enter to save the address/)).toBeTruthy();

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onUpdate).toHaveBeenCalledExactlyOnceWith('slug', 'company/team');
  });

  it('keeps the address it had on Escape, and saves nothing as the field is left untouched', () => {
    const onUpdate = vi.fn();
    drawnIn({ id: 'about', name: 'About', slug: 'about', onUpdate });
    const field = screen.getByLabelText('Address');

    fireEvent.change(field, { target: { value: 'company' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    fireEvent.blur(field);

    expect(screen.getByDisplayValue('about')).toBeTruthy();
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('says the home is the home, and offers it no other type', () => {
    drawnIn({ id: 'home', name: 'Home', slug: '', default: true });

    expect(screen.getByText('The home page')).toBeTruthy();
    expect(screen.queryByText('This page is')).toBeNull();
  });
});

describe('the unavailable page’s settings', () => {
  const down = { ...page('down', 'Back soon', ''), attributes: { name: 'Back soon', pageType: 'unavailable' } };
  const checkout = page('checkout', 'Checkout', 'checkout');
  const payments = {
    id: 'payments',
    attributes: { essential: true },
    definition: { rootId: 'checkout', label: 'Api', type: 'apiContainer', items: [], runtime: 'server' as const }
  };
  const drawnWith = (flat: Record<string, unknown>) =>
    render(
      <StoreProvider value={{ schema: { flat, pages: Object.keys(flat), pageFolders: [] } }}>
        <Settings id="down" name="Back soon" pageType="unavailable" />
      </StoreProvider>
    );

  // The two provider cases are about the providers marked essential: which, and on which page.
  it('names the space’s essential providers and the page each is on', () => {
    drawnWith({ down, checkout, payments });

    expect(screen.getByText('Essential providers')).toBeTruthy();
    expect(screen.getByText('payments')).toBeTruthy();
    expect(screen.getByText(/on Checkout/)).toBeTruthy();
  });

  it('says the provider cases never happen where no provider is essential, and how to make one', () => {
    drawnWith({ down, checkout });

    expect(screen.getByText(/No provider of this space is marked essential/)).toBeTruthy();
  });

  // What "too slow" is: the server's wait, said as a number rather than as "what the page waits".
  it('says how long the server waits before a provider is too slow', () => {
    drawnWith({ down, checkout });

    expect(screen.getByText(/within what the server waits for one: 5 s/)).toBeTruthy();
  });
});

describe('a page’s settings in a space that serves tenants', () => {
  const drawnWith = (settings: Record<string, unknown>, props: Parameters<typeof Settings>[0]) =>
    render(
      <StoreProvider value={{ schema: { ...schema, settings } }}>
        <Settings {...props} />
      </StoreProvider>
    );

  it('say where the page is served, and write it', () => {
    const onUpdate = vi.fn();
    drawnWith({ tenants: { brand: {} } }, { id: 'billing', tenant: 'required', onUpdate });

    fireEvent.click(header('Site'));
    expect(screen.getByDisplayValue('Tenants')).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('Tenants'), { target: { value: 'none' } });
    expect(onUpdate).toHaveBeenCalledWith('tenant', 'none');
  });

  it('say it is its folder’s word when its folder says whom it serves, with nothing to choose', () => {
    render(
      <StoreProvider
        value={{
          schema: {
            ...schema,
            pageFolders: [{ id: 'dashboard', name: 'Dashboard', slug: 'manage', tenant: 'required' }],
            settings: { tenants: { brand: {} } }
          }
        }}
      >
        <Settings id="billing" folder="dashboard" tenant="none" />
      </StoreProvider>
    );

    fireEvent.click(header('Site'));
    expect(screen.getByText('Tenants — said by its folder, Dashboard.')).toBeTruthy();
    expect(screen.queryByDisplayValue('Your space')).toBeNull();
  });

  it('have no such section where the space serves none', () => {
    drawnWith({}, { id: 'billing' });

    expect(screen.queryByText('Site')).toBeNull();
  });
});
