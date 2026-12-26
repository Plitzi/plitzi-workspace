import { describe, expect, it } from 'vitest';

import { elementOf, isElementTarget, isHtmlElement, isHtmlTag, isNodeTarget, nodeOf } from './eventTarget';

describe('eventTarget', () => {
  it('reads a target of another window as the node it is', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const inner = frame.contentDocument?.createElement('div') ?? null;

    expect(inner instanceof Node).toBe(false);
    expect(isElementTarget(inner)).toBe(true);
    frame.remove();
  });

  it('tells the elements of another window by their tag, and HTML from the rest', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const input = frame.contentDocument?.createElement('input') ?? null;

    expect(input instanceof HTMLInputElement).toBe(false);
    expect(isHtmlElement(input)).toBe(true);
    expect(isHtmlTag(input, 'input')).toBe(true);
    expect(isHtmlTag(input, 'a')).toBe(false);
    expect(isHtmlElement(document.createElementNS('http://www.w3.org/2000/svg', 'a'))).toBe(false);
    expect(isHtmlTag(null, 'a')).toBe(false);
    frame.remove();
  });

  it('tells a text node, a window and nothing apart from an element', () => {
    const text = document.createTextNode('a');

    expect(isNodeTarget(text)).toBe(true);
    expect(isElementTarget(text)).toBe(false);
    expect(isNodeTarget(window)).toBe(false);
    expect(isNodeTarget(null)).toBe(false);
    expect(nodeOf(text)).toBe(text);
    expect(nodeOf(window)).toBeNull();
  });

  it('hands an element on as itself and anything else as null', () => {
    const element = document.createElement('b');

    expect(elementOf(element)).toBe(element);
    expect(elementOf(document.createTextNode('a'))).toBeNull();
    expect(elementOf(window)).toBeNull();
  });
});
