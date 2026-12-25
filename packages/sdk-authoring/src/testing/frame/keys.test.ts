// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { pressKey } from './keys';

import type { PageWindow } from '../e2e';

const view: PageWindow = window;

const drawn = (html: string): void => {
  document.body.innerHTML = html;
};

const focus = (id: string): HTMLElement => {
  const node = document.getElementById(id);
  if (!node) {
    throw new Error(`no #${id}`);
  }

  node.focus();

  return node;
};

describe('a key, and what a browser does with one', () => {
  beforeEach(() => {
    // jsdom lays nothing out: every element counts as seen.
    Element.prototype.checkVisibility = () => true;
  });

  it('moves the focus with Tab, back with Shift, round the ends', () => {
    drawn('<a href="/" id="a">A</a><button disabled>off</button><button id="b">B</button><input id="c">');
    focus('a');
    const stops = ['Tab', 'Tab', 'Tab', 'Shift+Tab'].map(key => {
      pressKey(view, key);

      return document.activeElement?.id;
    });

    expect(stops).toEqual(['b', 'c', 'a', 'c']);
  });

  it('presses a button with Enter and Space, a link with Enter alone', () => {
    drawn('<button id="b">B</button><a href="#x" id="a">A</a>');
    const pressed = vi.fn();
    document.body.addEventListener('click', event => {
      pressed((event.target as Element).id);
    });
    focus('b');
    pressKey(view, 'Enter');
    pressKey(view, 'Space');
    focus('a');
    pressKey(view, 'Space');
    pressKey(view, 'Enter');

    expect(pressed.mock.calls.flat()).toEqual(['b', 'b', 'a']);
  });

  it('writes in a field, and nothing in one that is read only', () => {
    drawn('<input id="a" value="An"><input id="r" readonly value="kept">');
    const field = focus('a') as HTMLInputElement;
    pressKey(view, 'a');
    pressKey(view, '!');
    pressKey(view, 'Backspace');
    const kept = focus('r') as HTMLInputElement;
    pressKey(view, 'x');

    expect([field.value, kept.value]).toEqual(['Ana', 'kept']);
  });

  it('sends a form from its field, and does nothing by itself once the page refused it', () => {
    drawn('<form><input id="a"></form>');
    const sent = vi.fn((event: Event) => event.preventDefault());
    document.querySelector('form')?.addEventListener('submit', sent);
    const field = focus('a');
    pressKey(view, 'Enter');
    field.addEventListener('keydown', event => event.preventDefault());
    pressKey(view, 'Enter');

    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('is a shortcut with a modifier: told, and typed nowhere', () => {
    drawn('<input id="a">');
    const field = focus('a') as HTMLInputElement;
    const told = vi.fn();
    field.addEventListener('keydown', event => {
      told(event.key, event.metaKey);
    });
    pressKey(view, 'Meta+k');

    expect(told).toHaveBeenCalledWith('k', true);
    expect(field.value).toBe('');
  });
});
