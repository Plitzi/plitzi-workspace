import { describe, expect, it } from 'vitest';

import {
  agoOf,
  contextOf,
  elementAt,
  pageRootIn,
  pinPlace,
  signedBy,
  threadAddress,
  threadAskedIn,
  threadNumbers,
  threadsByPlace
} from './helpers';

import type { ReviewThread } from '@plitzi/sdk-shared/comments';

const thread = (id: string, elementId: string): ReviewThread => ({
  id,
  elementId,
  pageId: 'home',
  status: 'open',
  messages: [],
  createdAt: 1
});

describe('the review overlay', () => {
  it('finds the element of the space a click lands in, none outside it', () => {
    document.body.innerHTML =
      '<section data-plitzi-el="hero"><h1><span id="inner">Hi</span></h1></section><p id="out">x</p>';

    expect(elementAt(document.getElementById('inner'))?.getAttribute('data-plitzi-el')).toBe('hero');
    expect(elementAt(document.getElementById('out'))).toBeUndefined();
    expect(elementAt(null)).toBeUndefined();
  });

  it('says where the guest sees the page: its breakpoint by width, its theme by the page’s class', () => {
    const root = document.createElement('html');
    root.classList.add('dark');

    expect(contextOf(1440, root)).toEqual({ breakpoint: 'desktop', theme: 'dark' });
    expect(contextOf(390, document.createElement('html'))).toEqual({ breakpoint: 'mobile' });
  });

  it('splits the threads by whether their element is on this page', () => {
    expect(threadsByPlace([thread('a', 'hero'), thread('b', 'faq')], id => id === 'hero')).toEqual({
      here: [thread('a', 'hero')],
      elsewhere: [thread('b', 'faq')]
    });
  });

  it('signs a guest by their name, an agent by its application, the team by name', () => {
    const at = { id: 'm', at: 1, body: 'Hi' };

    expect(signedBy({ ...at, author: 'Ana', guest: true })).toBe('Ana (guest)');
    expect(signedBy({ ...at, author: 'bruno', client: 'Claude' })).toBe('Claude for bruno');
    expect(signedBy({ ...at, author: 'bruno' })).toBe('bruno');
  });
});

describe('pageRootIn', () => {
  it('finds the page being looked at, as the element it is drawn as, and none outside a page', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<div data-plitzi-el="site"><div class="plitzi-component__page" data-plitzi-el="home"><p data-plitzi-el="t"></p></div></div>';

    expect(pageRootIn(root)?.getAttribute('data-plitzi-el')).toBe('home');
    expect(pageRootIn(document.createElement('div'))).toBeUndefined();
  });
});

describe('going to a thread on another page', () => {
  it('opens the page on the review link, the thread in its hash, and reads it back there', () => {
    const address = threadAddress('/journal', 'plitzi-review', 'tok en', 't1');

    expect(address).toBe('/journal?plitzi-review=tok+en#plitzi-thread=t1');
    expect(threadAskedIn(new URL(address, 'https://shop.test').hash)).toBe('t1');
    expect(threadAskedIn('')).toBeUndefined();
  });

  it('numbers the threads in the order they were opened, so a new one never renumbers the rest', () => {
    const later = { ...thread('b', 'hero'), createdAt: 20 };
    const first = { ...thread('a', 'hero'), createdAt: 10 };

    expect([...threadNumbers([later, first])]).toEqual([
      ['a', 1],
      ['b', 2]
    ]);
  });
});

describe('agoOf', () => {
  it('says how long ago a message was written, in the unit a guest reads it in', () => {
    const now = 10 * 24 * 3_600_000;

    expect(agoOf(now - 20_000, now)).toBe('just now');
    expect(agoOf(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(agoOf(now - 3 * 3_600_000, now)).toBe('3 h ago');
    expect(agoOf(now - 2 * 24 * 3_600_000, now)).toBe('2 d ago');
  });
});

describe('pinPlace', () => {
  const window = { width: 1000, height: 800 };

  it('keeps the pin of an element as wide as the page inside the window, at its top as the page scrolls', () => {
    expect(pinPlace({ top: 100, right: 400, bottom: 200 }, window)).toEqual({ left: 388, top: 88 });
    expect(pinPlace({ top: -1200, right: 1000, bottom: 1800 }, window)).toEqual({ left: 970, top: 6 });
  });

  it('leaves an element scrolled out of view with its pin out of view too', () => {
    expect(pinPlace({ top: -300, right: 400, bottom: -200 }, window).top).toBe(-312);
  });
});
