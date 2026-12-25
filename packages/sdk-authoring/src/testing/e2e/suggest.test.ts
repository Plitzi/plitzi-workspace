import { describe, expect, it } from 'vitest';

import { e2e } from './define';
import { e2eTestProblems } from './problems';
import { suggestedTests } from './suggest';
import { button, form, formControl, heading, link, text } from '../../elements';
import { authorSpace } from '../../schema';

import type { E2eTest, Schema } from '@plitzi/sdk-shared';

const shop = (): Schema =>
  authorSpace({
    name: 'Shop',
    permanentUrl: 'shop',
    pages: [
      {
        id: 'home',
        name: 'Home',
        slug: '',
        body: [
          heading('The shop', { id: 'home-title', subType: 'h1' }),
          link({ id: 'to-menu', href: 'menu', content: 'Menu' }),
          form({
            id: 'contact',
            managedByInteractions: true,
            children: [
              formControl({ id: 'contact-email', name: 'email', subType: 'email', label: 'Email' }),
              formControl({ id: 'contact-key', name: 'key', subType: 'password', label: 'Key' }),
              button({ id: 'contact-send', subType: 'submit', content: 'Send' })
            ]
          })
        ]
      },
      { id: 'menu', name: 'Menu', slug: 'menu', body: [text('Bread', { id: 'bread' })] },
      { id: 'room', name: 'Room', slug: 'r/:slug', body: [text('A room', { id: 'room-text' })] },
      { id: 'sign-in', name: 'Sign in', slug: 'sign-in', body: [text('Sign in', { id: 'sign-in-text' })] },
      {
        id: 'account',
        name: 'Account',
        slug: 'account',
        accessLevel: 'authenticated',
        unauthorizedRedirect: 'sign-in',
        body: [text('Yours', { id: 'account-text' })]
      }
    ]
  }).schema;

const suggested = (schema: Schema, tests: E2eTest[] = []) => suggestedTests(schema, tests).map(each => each.test);

describe('the tests a space should have', () => {
  it('are each a whole test the space answers as it is', () => {
    const schema = shop();

    expect(e2eTestProblems(schema, suggested(schema))).toEqual([]);
  });

  it('open the pages no test opens, each told by its address and its heading', () => {
    const pages = suggested(shop()).find(test => test.id === 'pages-open');

    expect(pages?.steps).toEqual([
      e2e.expectPage('/'),
      e2e.expectShown('home-title'),
      e2e.goto('/menu'),
      e2e.expectPage('/menu'),
      e2e.goto('/sign-in'),
      e2e.expectPage('/sign-in')
    ]);
    const rest = suggested(shop(), [
      { id: 'a', title: 'A', page: '/', steps: [e2e.goto('/menu?day=1'), e2e.expectPage('/sign-in')] }
    ]);
    expect(rest.some(test => test.id === 'pages-open')).toBe(false);
  });

  it('count a page as opened by the link a test presses to it', () => {
    const schema = shop();
    const steps = [e2e.click('to-menu'), e2e.expectPage('/sign-in')];

    expect(suggested(schema, [{ id: 'a', title: 'A', page: '/', steps }]).some(test => test.id === 'pages-open')).toBe(
      false
    );
  });

  // Sent, a form writes: a message in somebody's inbox each run. What it does is the author's to record.
  it('fill a form as a visitor would, and never send it nor make up a secret', () => {
    const fills = suggested(shop()).find(test => test.id === 'fills-contact');

    expect(fills?.steps).toEqual([
      e2e.type('contact-email', 'ana@example.com'),
      e2e.expectValue('contact-email', 'ana@example.com'),
      e2e.expectEnabled('contact-send')
    ]);
  });

  it('send a guest away from a page for signed-in visitors, where the page itself says', () => {
    const guest = suggested(shop()).find(test => test.id === 'guest-account');

    expect(guest).toMatchObject({ page: '/', steps: [e2e.goto('/account'), e2e.expectPage('/sign-in')] });
  });

  it('are none once the space’s own cover them, and never take the id of one it has', () => {
    const schema = shop();
    const own = suggested(schema);

    expect(suggested(schema, own)).toEqual([]);
    expect(suggested(schema, [{ id: 'fills-contact', title: 'Other', page: '/', steps: [] }])).toContainEqual(
      expect.objectContaining({ id: 'fills-contact-2' })
    );
  });
});
