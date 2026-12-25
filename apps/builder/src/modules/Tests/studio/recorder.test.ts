import { afterEach, describe, expect, it, vi } from 'vitest';

import { pickOn, recordOn } from './recorder';
import { canvasDocument, pick } from './tests/canvasDocument';

import type { E2eExpectation, E2eStep } from '@plitzi/sdk-shared';

const PAGE =
  '<button data-plitzi-el="add">Add</button><b data-plitzi-el="count">0</b><input data-plitzi-el="name" /><p data-plitzi-el="hello" hidden></p>';

const recording = (html = PAGE) => {
  const inner = canvasDocument(html);
  const steps: E2eStep[] = [];
  const offered: E2eExpectation[][] = [];
  const recorder = recordOn(inner, {
    address: () => '/',
    flat: () => ({}),
    onStep: step => steps.push(step),
    onChange: checks => offered.push(checks)
  });

  return { inner, steps, offered, recorder };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('what a person does on the page, recorded', () => {
  it('is each press, with what it changed whenever it changes — an answer that comes later too', async () => {
    const { inner, steps, offered, recorder } = recording();
    pick(inner, 'button').click();
    pick(inner, 'b').textContent = '1';

    expect(steps).toEqual([{ kind: 'click', element: 'add' }]);
    await vi.waitFor(() => expect(offered.at(-1)).toEqual([{ kind: 'expectText', element: 'count', text: '1' }]));
    pick(inner, 'b').textContent = '2';
    await vi.waitFor(() => expect(offered.at(-1)).toEqual([{ kind: 'expectText', element: 'count', text: '2' }]));
    recorder.stop();
  });

  // The page greets as each letter is typed: read as the field was left, nothing had changed.
  it('compares what a field filled changed with the page as the field was entered', async () => {
    const { inner, steps, offered, recorder } = recording();
    const field = pick(inner, 'input');
    field.dispatchEvent(new Event('focusin', { bubbles: true }));
    Reflect.set(field, 'value', 'Ana');
    pick(inner, 'p').hidden = false;
    pick(inner, 'p').textContent = 'Hello Ana';
    field.dispatchEvent(new Event('change', { bubbles: true }));

    expect(steps).toEqual([{ kind: 'type', element: 'name', text: 'Ana' }]);
    await vi.waitFor(() =>
      expect(offered.at(-1)).toEqual([{ kind: 'expectText', element: 'hello', text: 'Hello Ana' }])
    );
    recorder.stop();
  });

  it('ends when it is stopped', () => {
    const { inner, steps, recorder } = recording();
    recorder.stop();
    pick(inner, 'button').click();

    expect(steps).toEqual([]);
  });
});

describe('an element picked to be checked', () => {
  it('is read and never pressed, and the page is left as it was once done', () => {
    const inner = canvasDocument(PAGE);
    const pressed = vi.fn();
    const button = pick(inner, 'button');
    button.addEventListener('click', pressed);
    const picked: E2eExpectation[][] = [];
    const stop = pickOn(inner, checks => picked.push(checks));
    button.dispatchEvent(new Event('pointerdown', { bubbles: true, cancelable: true }));
    button.click();

    expect(picked).toHaveLength(1);
    expect(picked[0][0]).toEqual({ kind: 'expectText', element: 'add', text: 'Add' });
    expect(pressed).not.toHaveBeenCalled();

    stop();
    button.click();
    expect(pressed).toHaveBeenCalledOnce();
    expect(inner.querySelector('style')).toBeNull();
  });
});
