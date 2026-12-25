import { isExpectation } from '@plitzi/sdk-authoring';

import type { PlayedTest, StepPlay } from './TestStudioContext';
import type { E2eResult, E2eRunOptions } from '@plitzi/sdk-authoring';
import type { E2eStep, E2eTest, Schema } from '@plitzi/sdk-shared';
import type { TSpaceE2eResult } from '@plitzi/sdk-shared/network';

/** What a play in the Tests area is made of, without the area: devices, how a step and a flow stand, the lit tone. */

/** The builder's device for a width: the canvas a flow of that width is played in. */
export const deviceOf = (width = 1440): 'mobile' | 'tablet' | 'desktop' =>
  width <= 480 ? 'mobile' : width <= 1024 ? 'tablet' : 'desktop';

/** A time as a person reads it: `1.3 s`. */
export const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** A played step as the area shows it. */
export const playOf = (step: { ok: boolean; ms: number; read?: string }): StepPlay =>
  step.ok ? { state: 'passed', ms: step.ms } : { state: 'failed', read: step.read ?? 'it did not hold' };

/** What only a browser of its own plays — the space's actions answered by the flow, a held clock — said, or none. */
export const needsServer = (flow: E2eTest): string | undefined =>
  flow.clock ? "it holds the page's clock" : flow.answers ? "it answers the space's actions itself" : undefined;

/** How a test went, wherever it was played: where it stands, each of its steps, and what came of it in a sentence. */
export const playedOf = (result: E2eResult | TSpaceE2eResult, on?: 'server'): PlayedTest => {
  const plays = result.steps.map((step): StepPlay => (step.notRun ? { state: 'notRun' } : playOf(step)));
  const where = on ? { on } : {};
  if ('stopped' in result && result.stopped) {
    return {
      state: { state: 'stopped' },
      plays,
      outcome: { ok: false, said: 'Stopped. The page shows the result of the last step.' }
    };
  }

  if (result.ok) {
    return {
      state: { state: 'passed', ms: result.ms, steps: result.steps.length, ...where },
      plays,
      outcome: {
        ok: true,
        said: `Passed ${String(result.steps.length)} steps in ${seconds(result.ms)}${on ? ' on the server' : ''}.`
      }
    };
  }

  const at = result.steps.findIndex(step => !step.ok && step.notRun !== true);
  const read = result.problem ?? result.steps.at(at)?.read ?? 'it did not hold';

  return {
    state: { state: 'failed', read, ...(result.problem ? {} : { at }), ...where },
    plays,
    outcome: {
      ok: false,
      said: result.problem ?? `Failed at step ${String(at + 1)}${on ? ' on the server' : ''}.`
    }
  };
};

/** The canvas' document, once it has one. */
export const documentOf = (frame: { current: HTMLIFrameElement | null }) => frame.current?.contentDocument;

/** How a step is lit on the page: something done, or something checked. */
export const toneOf = (step: E2eStep) => (isExpectation(step) ? 'check' : 'act');

/** How long a check is held before it fails, on the canvas — the page is the editor's, already loaded. */
const CHECK_MS = 3000;

/** What a play is handed by whoever runs it: its stop, and what it says before and after each step. */
export type PlayHooks = Pick<E2eRunOptions, 'beforeStep' | 'onStep'> & { signal: AbortSignal };

/** A play's hooks that show the canvas as its first step is reached (`settling`). */
export const shownFromFirstStep = (hooks: PlayHooks, show: () => void): PlayHooks => ({
  ...hooks,
  beforeStep: async (step, index) => {
    show();
    await hooks.beforeStep?.(step, index);
  }
});

/** What a flow played on the canvas runs with: the editor's page, its element checks as `space` holds them. */
export const canvasRun = (
  played: E2eTest,
  { signal, beforeStep, onStep }: PlayHooks,
  space: Schema
): E2eRunOptions => ({
  origin: window.location.origin,
  expectMs: CHECK_MS,
  signal,
  space,
  open: async opened => {
    await opened.goto(new URL(played.page, window.location.origin).href, { waitUntil: 'domcontentloaded' });
  },
  ...(beforeStep ? { beforeStep } : {}),
  ...(onStep ? { onStep } : {})
});
