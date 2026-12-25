import { afterEach, describe, expect, it } from 'vitest';

import { canvasDocument, pick } from './tests/canvasDocument';
import { checksOfChange, checksOfElement, seePage } from './whatChanged';

const changed = (html: string, change: (inner: Document) => void, went = '/') => {
  const inner = canvasDocument(html);
  const before = seePage(inner, '/');
  change(inner);

  return checksOfChange(before, seePage(inner, went));
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the checks what a step changed is worth', () => {
  it('are none where nothing changed', () => {
    expect(changed('<p data-plitzi-el="a">Hi</p>', () => undefined)).toEqual([]);
  });

  it('are the new page and its heading when it went elsewhere — not every word that differs', () => {
    const checks = changed(
      '<p data-plitzi-el="a">Hi</p>',
      inner => {
        inner.body.innerHTML = '<h1 data-plitzi-el="title">Thank you</h1><p data-plitzi-el="b">Soon</p>';
      },
      '/thanks?order=3#top'
    );

    expect(checks).toEqual([
      { kind: 'expectPage', path: '/thanks' },
      { kind: 'expectText', element: 'title', text: 'Thank you' }
    ]);
  });

  it('are what the new page says back of what was typed', () => {
    const inner = canvasDocument('<input data-plitzi-el="name" />');
    const before = seePage(inner, '/basket');
    inner.body.innerHTML = '<h1 data-plitzi-el="title">Soon</h1><p data-plitzi-el="thanks">Thanks, Ana!</p>';

    expect(checksOfChange(before, seePage(inner, '/thanks'), ['Ana'])).toEqual([
      { kind: 'expectPage', path: '/thanks' },
      { kind: 'expectText', element: 'title', text: 'Soon' },
      { kind: 'expectText', element: 'thanks', text: 'Thanks, Ana!' }
    ]);
  });

  it('are what appeared, the outermost of it, and what went', () => {
    const checks = changed(
      '<div data-plitzi-el="dialog" hidden><p data-plitzi-el="words">Sure?</p></div><p data-plitzi-el="old">Old</p>',
      inner => {
        pick(inner, '[data-plitzi-el="dialog"]').hidden = false;
        pick(inner, '[data-plitzi-el="old"]').hidden = true;
      }
    );

    expect(checks).toEqual([
      { kind: 'expectShown', element: 'dialog' },
      { kind: 'expectHidden', element: 'old' }
    ]);
  });

  it('are how many a list has now, and the words that changed', () => {
    const checks = changed(
      '<b data-plitzi-el="total">0</b><ul data-plitzi-el="list"><li data-plitzi-el="row">Rye</li></ul>',
      inner => {
        pick(inner, 'b').textContent = '2';
        pick(inner, 'ul').innerHTML += '<li data-plitzi-el="row">Oat</li>';
      }
    );

    expect(checks).toEqual([
      { kind: 'expectCount', element: 'row', count: 2 },
      { kind: 'expectText', element: 'total', text: '2' }
    ]);
  });

  it('are a button that woke up, and a box that is on', () => {
    const checks = changed(
      '<button data-plitzi-el="send" disabled>Send</button><input data-plitzi-el="terms" type="checkbox" />',
      inner => {
        pick(inner, 'button').removeAttribute('disabled');
        pick(inner, 'input').click();
      }
    );

    expect(checks).toEqual([
      { kind: 'expectEnabled', element: 'send' },
      { kind: 'expectChecked', element: 'terms' }
    ]);
  });

  it('are four at most', () => {
    const many = Array.from({ length: 9 }, (_none, at) => `<p data-plitzi-el="p${String(at)}" hidden>x</p>`).join('');

    expect(changed(many, inner => inner.querySelectorAll('p').forEach(p => (p.hidden = false)))).toHaveLength(4);
  });
});

describe('what may be checked of the element pressed', () => {
  it('is its words, that it shows, and that it can be used', () => {
    const inner = canvasDocument('<button data-plitzi-el="buy">Buy   now</button>');

    expect(checksOfElement(pick(inner, 'button'))).toEqual([
      { kind: 'expectText', element: 'buy', text: 'Buy now' },
      { kind: 'expectShown', element: 'buy' },
      { kind: 'expectEnabled', element: 'buy' }
    ]);
  });

  it('is what a field holds, as its choice reads', () => {
    const inner = canvasDocument(
      '<select data-plitzi-el="size"><option value="s">Small</option><option value="l" selected>Large</option></select>'
    );

    expect(checksOfElement(pick(inner, 'select'))[0]).toEqual({ kind: 'expectValue', element: 'size', value: 'Large' });
  });

  it('is how many there are, for one a list repeats', () => {
    const inner = canvasDocument('<p data-plitzi-el="row">a</p><p data-plitzi-el="row">b</p>');

    expect(checksOfElement(pick(inner, 'p'))).toContainEqual({ kind: 'expectCount', element: 'row', count: 2 });
  });
});
