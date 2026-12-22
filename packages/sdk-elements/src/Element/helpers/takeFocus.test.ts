import { afterEach, describe, expect, it, vi } from 'vitest';

import takeFocus from './takeFocus';

/** A page whose field refuses the focus `refusals` times, as one the browser still counts as hidden does. */
const pageWith = (refusals: number) => {
  document.body.innerHTML = '<button>Behind</button><div tabindex="-1"><input /></div>';
  const field = document.querySelector('input') as HTMLInputElement;
  const focus = field.focus.bind(field);
  let left = refusals;
  const asked = vi.spyOn(field, 'focus').mockImplementation(options => {
    if (left === 0) {
      focus(options);
    }

    left = Math.max(0, left - 1);
  });

  return {
    field,
    asked,
    panel: document.querySelector('div') as HTMLDivElement,
    behind: document.querySelector('button') as HTMLButtonElement
  };
};

const frames = async (count: number): Promise<void> => {
  for (let frame = 0; frame < count; frame += 1) {
    await new Promise(resolve => requestAnimationFrame(resolve));
  }
};

describe('takeFocus', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('takes it at once, and asks no more', async () => {
    const { field, asked } = pageWith(0);
    takeFocus(field);
    expect(document.activeElement).toBe(field);

    await frames(3);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('asks again on the next frame while the browser refuses it', async () => {
    const { field, behind } = pageWith(1);
    behind.focus();
    takeFocus(field);
    expect(document.activeElement).toBe(behind);

    await frames(2);
    expect(document.activeElement).toBe(field);
  });

  it('takes it from the panel it is in', async () => {
    const { field, panel } = pageWith(1);
    takeFocus(field);
    panel.focus();

    await frames(2);
    expect(document.activeElement).toBe(field);
  });

  it('leaves it with whatever the person went to meanwhile', async () => {
    const { field, behind } = pageWith(1);
    takeFocus(field);
    behind.focus();

    await frames(3);
    expect(document.activeElement).toBe(behind);
  });

  it('stops asking once told to, and in the end by itself', async () => {
    const stopped = pageWith(1);
    takeFocus(stopped.field)();
    await frames(3);
    expect(stopped.asked).toHaveBeenCalledTimes(1);

    const never = pageWith(100);
    takeFocus(never.field);
    await frames(10);
    expect(never.asked).toHaveBeenCalledTimes(6);
  });
});
