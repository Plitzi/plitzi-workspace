import { describe, expect, it } from 'vitest';

import { MOTION_PLAY_CSS, MOTION_STILL_CSS } from '@plitzi/sdk-shared/schema';

import { ANIMATIONS_STILL_CSS, canvasMotionCss, isSpaceMotion, PREVIEW_CANVAS_CSS } from './canvasMotionCss';

describe('canvasMotionCss', () => {
  // The space's own animations ran on while its motion was held: an animation is motion as much as an arrival.
  it('holds motion still while editing — the space’s own animations too — and plays it with Play', () => {
    expect(canvasMotionCss(false, false)).toBe(`${MOTION_STILL_CSS}\n${ANIMATIONS_STILL_CSS}`);
    expect(canvasMotionCss(false, true)).toBe(MOTION_PLAY_CSS);
  });

  it('holds only the space’s elements, never the builder’s own marks, and no transition', () => {
    const rules = ANIMATIONS_STILL_CSS.slice(0, ANIMATIONS_STILL_CSS.indexOf('{')).split(',');

    expect(rules.every(rule => rule.trim().startsWith('.builder-iframe .plitzi-component'))).toBe(true);
    expect(ANIMATIONS_STILL_CSS).toContain('{ animation: none !important; }');
    expect(ANIMATIONS_STILL_CSS).not.toMatch(/transition/);
  });

  it('leaves motion to the page in preview, and keeps an arrival from the side from scrolling the canvas', () => {
    expect(canvasMotionCss(true, false)).toBe(PREVIEW_CANVAS_CSS);
    expect(canvasMotionCss(true, true)).toBe(PREVIEW_CANVAS_CSS);
    expect(PREVIEW_CANVAS_CSS).toMatch(/overflow-x: hidden/);
  });

  // Play restarted the builder's own marks in the frame with the space's motion: only the space's is played again.
  it('restarts the space’s motion and animations on Play, never a builder mark’s nor a transition', () => {
    document.body.innerHTML =
      '<div class="builder-iframe"><div class="plitzi-component"><span id="inner"></span></div><i id="mark"></i></div>';
    const inner = document.getElementById('inner');
    const element = document.querySelector('.plitzi-component');
    const mark = document.getElementById('mark');

    expect(isSpaceMotion({ animationName: 'spin-logo', effect: { target: inner } })).toBe(true);
    expect(isSpaceMotion({ animationName: 'plitzi-motion-rise', effect: { target: element } })).toBe(true);
    expect(isSpaceMotion({ animationName: 'builder-pulse', effect: { target: mark } })).toBe(false);
    expect(isSpaceMotion({ transitionProperty: 'opacity', effect: { target: inner } })).toBe(false);
    expect(isSpaceMotion({ animationName: 'spin-logo', effect: null })).toBe(false);
  });
});
