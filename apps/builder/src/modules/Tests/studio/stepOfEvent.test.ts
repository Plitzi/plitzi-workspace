import { afterEach, describe, expect, it } from 'vitest';

import { changeStep, clickStep, keySteps, withStep } from './stepOfEvent';

import type { E2eStep } from '@plitzi/sdk-shared';

// The canvas is an iframe: what is recorded happens in another document, whose nodes are of another realm.
const canvas = (html: string): Document => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const inner = frame.contentDocument;
  if (!inner) {
    throw new Error('jsdom gave the iframe no document');
  }

  inner.body.innerHTML = html;

  return inner;
};

const eventOn = (target: Element, type: string): Event => {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, 'target', { value: target });

  return event;
};

const pick = (inner: Document, selector: string): Element => {
  const found = inner.querySelector(selector);
  if (!found) {
    throw new Error(`no ${selector} in the canvas`);
  }

  return found;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the step a click in the canvas records', () => {
  it('is a press of the closest element of the space, by its id', () => {
    const inner = canvas('<div data-plitzi-el="cta"><span>Buy now</span></div>');

    expect(clickStep(eventOn(pick(inner, 'span'), 'click'))).toEqual({ kind: 'click', element: 'cta' });
  });

  it('names which copy of an element a list draws more than once', () => {
    const inner = canvas('<p data-plitzi-el="row">a</p><p data-plitzi-el="row">b</p><p data-plitzi-el="row">c</p>');

    expect(clickStep(eventOn(inner.querySelectorAll('p')[1], 'click'))).toEqual({
      kind: 'click',
      element: 'row:2'
    });
  });

  // A click on the icon of a button named the icon: the step broke as soon as the icon was changed.
  it('is the button around the icon or the words pressed, never what is inside it', () => {
    const inner = canvas(
      '<button data-plitzi-el="buy"><span data-plitzi-el="buy-icon">+</span><b data-plitzi-el="buy-text">Buy</b></button>'
    );

    expect(clickStep(eventOn(pick(inner, 'span'), 'click'))).toEqual({ kind: 'click', element: 'buy' });
    expect(clickStep(eventOn(pick(inner, 'b'), 'click'))).toEqual({ kind: 'click', element: 'buy' });
  });

  it('is the element around that does something when pressed, where nothing pressed is a control', () => {
    const inner = canvas('<div data-plitzi-el="card"><p data-plitzi-el="name">Rye</p></div>');
    const flat = {
      card: {
        definition: {
          interactions: {
            a: {
              id: 'a',
              type: 'trigger' as const,
              action: 'onClick',
              title: '',
              elementId: 'card',
              params: {},
              preview: {},
              beforeNode: '',
              afterNode: '',
              flowId: 'f',
              enabled: true
            }
          }
        }
      }
    };

    expect(clickStep(eventOn(pick(inner, 'p'), 'click'), flat)).toEqual({ kind: 'click', element: 'card' });
    expect(clickStep(eventOn(pick(inner, 'p'), 'click'))).toEqual({ kind: 'click', element: 'name' });
  });

  it('keeps the point in an element that draws several buttons of its own', () => {
    const inner = canvas('<div data-plitzi-el="stepper"><button>-</button><button>+</button></div>');
    pick(inner, '[data-plitzi-el]').getBoundingClientRect = () => new DOMRect(0, 0, 100, 20);
    const event = eventOn(pick(inner, 'button:last-child'), 'click');
    Object.defineProperty(event, 'clientX', { value: 90 });
    Object.defineProperty(event, 'clientY', { value: 10 });

    expect(clickStep(event)).toEqual({ kind: 'click', element: 'stepper', point: { x: 90, y: 50 } });
  });

  // The browser hands a label's press to its box with a click of its own: recorded twice, it ended as it was.
  it('is none for a label, whose field is pressed right after', () => {
    const inner = canvas(
      '<div data-plitzi-el="terms"><label><span>I agree</span><input type="checkbox" /></label></div>'
    );

    expect(clickStep(eventOn(pick(inner, 'span'), 'click'))).toBeUndefined();
    expect(clickStep(eventOn(pick(inner, 'input'), 'click'))).toEqual({ kind: 'click', element: 'terms' });
  });

  it('is none for a choice or a date opened: what it is given is the step', () => {
    const inner = canvas('<select data-plitzi-el="size"></select><input data-plitzi-el="day" type="date" />');

    expect(clickStep(eventOn(pick(inner, 'select'), 'click'))).toBeUndefined();
    expect(clickStep(eventOn(pick(inner, 'input'), 'click'))).toBeUndefined();
  });

  it('records nothing for a click on nothing of the space', () => {
    const inner = canvas('<div><span>outside</span></div>');

    expect(clickStep(eventOn(pick(inner, 'span'), 'click'))).toBeUndefined();
  });
});

describe('the step a field changed records', () => {
  it('is what was typed in it', () => {
    const inner = canvas('<input data-plitzi-el="email" type="email" />');
    const field = pick(inner, 'input');
    Reflect.set(field, 'value', 'ana@example.com');

    expect(changeStep(eventOn(field, 'change'))).toEqual({ kind: 'type', element: 'email', text: 'ana@example.com' });
  });

  it('is none for a box or a choice: the click that changed it is its step', () => {
    const inner = canvas('<input data-plitzi-el="terms" type="checkbox" />');

    expect(changeStep(eventOn(pick(inner, 'input'), 'change'))).toBeUndefined();
  });
});

describe('what else a field is given', () => {
  it('is a choice by its words, and a file by its name', () => {
    const inner = canvas(
      '<select data-plitzi-el="size"><option value="s">Small</option><option value="l" selected>Large</option></select><input data-plitzi-el="menu" type="file" />'
    );
    const file = pick(inner, 'input');
    Object.defineProperty(file, 'value', { value: 'C:\\fakepath\\menu.pdf' });

    expect(changeStep(eventOn(pick(inner, 'select'), 'change'))).toEqual({
      kind: 'type',
      element: 'size',
      text: 'Large'
    });
    expect(changeStep(eventOn(file, 'change'))).toEqual({ kind: 'type', element: 'menu', text: 'menu.pdf' });
  });
});

describe('the steps a key pressed records', () => {
  const keyOn = (target: Element, key: string, held: Record<string, boolean> = {}): Event =>
    Object.assign(eventOn(target, 'keydown'), { key, ...held });

  it('are Escape and a shortcut of the page, never writing nor the editing keys', () => {
    const body = pick(canvas('<p data-plitzi-el="p"></p>'), 'p');

    expect(keySteps(keyOn(body, 'Escape'))).toEqual([{ kind: 'press', key: 'Escape' }]);
    expect(keySteps(keyOn(body, 'K', { metaKey: true }))).toEqual([{ kind: 'press', key: 'Meta+k' }]);
    expect(keySteps(keyOn(body, 'v', { metaKey: true }))).toEqual([]);
    expect(keySteps(keyOn(body, 'a'))).toEqual([]);
  });

  it('are what was typed and Enter, in a field no button sends — whose own press is the step', () => {
    const search = canvas('<input data-plitzi-el="search" />');
    const field = pick(search, 'input');
    Reflect.set(field, 'value', 'rye');
    const sent = canvas('<form><input data-plitzi-el="email" value="a" /><button>Send</button></form>');

    expect(keySteps(keyOn(field, 'Enter'))).toEqual([
      { kind: 'type', element: 'search', text: 'rye' },
      { kind: 'press', key: 'Enter' }
    ]);
    expect(keySteps(keyOn(pick(sent, 'input'), 'Enter'))).toEqual([]);
  });
});

describe('a step written after the others', () => {
  const typed = (text: string): E2eStep => ({ kind: 'type', element: 'name', text });
  const press: E2eStep = { kind: 'click', element: 'name' };

  it('takes the place of the press that went into the field, and of what was typed in it before', () => {
    expect(withStep([press], typed('Ana'))).toEqual([typed('Ana')]);
    expect(withStep([press, press, press], typed('Ana'))).toEqual([typed('Ana')]);
    expect(withStep([typed('An')], typed('Ana'))).toEqual([typed('Ana')]);
    expect(withStep([{ kind: 'click', element: 'open' }], typed('Ana'))).toHaveLength(2);
  });

  it('is not written again when the field tells of it after Enter', () => {
    const enter: E2eStep = { kind: 'press', key: 'Enter' };

    expect(withStep([typed('Ana'), enter], typed('Ana'))).toEqual([typed('Ana'), enter]);
  });
});

// A quake pressed on a map's canvas: played back on the element's centre, the press would land elsewhere.
describe('a press on a canvas, recorded', () => {
  it('keeps where in its element it landed, in percent of the element’s box', () => {
    const inner = canvas('<div data-plitzi-el="map"><canvas></canvas></div>');
    const map = pick(inner, '[data-plitzi-el="map"]');
    map.getBoundingClientRect = () => new DOMRect(100, 50, 400, 200);
    const event = eventOn(pick(inner, 'canvas'), 'click');
    Object.defineProperty(event, 'clientX', { value: 220 });
    Object.defineProperty(event, 'clientY', { value: 170 });

    expect(clickStep(event)).toEqual({ kind: 'click', element: 'map', point: { x: 30, y: 60 } });
    expect(clickStep(eventOn(map, 'click'))).toEqual({ kind: 'click', element: 'map' });
  });
});
