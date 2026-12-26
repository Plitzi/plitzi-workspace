import { createContext } from 'react';

import { STEP_DELAY_MS } from './stepDelay';

import type { PagePicture } from './pagePicture';
import type { Pictures } from './pictures';
import type { E2eExpectation, E2eStep, E2eTest, SpaceTests } from '@plitzi/sdk-shared';
import type { TSpaceE2eResult } from '@plitzi/sdk-shared/network';

/**
 * The builder's Tests area: the space's tests, listed with how each went; and the one open, its steps beside the page
 * they are played on. What is pressed beside the page is played on it: a step pressed replays the test up to it, Record
 * turns what is done on the page into steps.
 *
 * Every play starts as a new visitor would: the canvas drawn again and the state empty. What the author had in state is
 * put back when the area closes.
 */

/** How one step went the last time its test was played. */
export type StepPlay =
  | { state: 'next' }
  | { state: 'running' }
  | { state: 'passed'; ms: number }
  | { state: 'failed'; read: string }
  | { state: 'notRun' };

/** The space a test was played on, as its print tells it, and the pages of it the test went through. */
type PlayedOn = { space?: string; pages?: readonly string[] };

/**
 * Where a test stands: not played yet, waiting its turn, playing, how its last play ended — here, or `on` the server,
 * and of which `space` (`spaceFingerprint`), by the `pages` it went through: whole where they are not known —, one played
 * before the space changed, or one only the server plays.
 */
export type FlowState =
  | { state: 'idle' }
  | { state: 'queued' }
  | { state: 'playing'; played: number }
  | ({ state: 'passed'; ms: number; steps: number; on?: 'server' } & PlayedOn)
  | ({ state: 'failed'; read: string; at?: number; on?: 'server' } & PlayedOn)
  | { state: 'outdated'; was: 'passed' | 'failed' }
  | { state: 'stopped' }
  | { state: 'server'; why: string };

/** What came of a play, in a sentence. */
export type Outcome = { ok: boolean; said: string };

/** How a test went the last time it was played, wherever it was. */
export type PlayedTest = { state: FlowState; plays: StepPlay[]; outcome: Outcome };

/** Checks proposed for the person to add: of what the last step changed, or of the element they pressed. */
export type OfferedChecks = { from: 'change' | 'element'; checks: E2eExpectation[] };

export type StudioMode = 'idle' | 'recording' | 'playing';

export type TestStudioValue = {
  /** Whether the Tests area is open: the canvas in it is the one played on. */
  active: boolean;
  /** Whether the page just drawn for a test is still being sent on as it opens — kept out of sight until it is still. */
  settling: boolean;
  /** The space's tests, as last saved — the list the area shows. */
  tests: SpaceTests;
  /** The test open, as edited so far; none while the list is shown. */
  flow?: E2eTest;
  /** Whether the test open changed since it was opened or saved. */
  dirty: boolean;
  mode: StudioMode;
  /** Tests being played in turn, as against the one open: all beside the `page`, or those pressed in the `list`. */
  suite?: 'page' | 'list';
  /** Held before its next step: Continue goes on, Next step plays that one step. */
  paused: boolean;
  /** Whether a press on the page picks the element to check, instead of pressing it. */
  checking: boolean;
  /** The checks proposed now, to add with a press. */
  offered?: OfferedChecks;
  /** How each step of the test open went, the last time it was played. */
  plays: (StepPlay | undefined)[];
  /** The page as it was at each step of the test open, the last time it was played or recorded. */
  pictures: (PagePicture | undefined)[];
  /** The same of every test: what the list shows of each. */
  allPictures: Pictures;
  /** The step whose picture is shown in the canvas' place; none while the page itself is. */
  looking?: number;
  look: (index: number | undefined) => void;
  /** Where each test stands, by id: its last play's word, here or on the server. */
  states: Partial<Record<string, FlowState>>;
  /** How each step of each test went the last time it was played — as it is played, those it reached. */
  stepPlays: Partial<Record<string, readonly (StepPlay | undefined)[]>>;
  /** How the last play of the test open ended; none while playing or before the first. */
  outcome?: Outcome;
  /** Draws the canvas anew: each play starts on a page as fresh as a visitor's. */
  canvasKey: number;
  /** The pause between two steps of a play, in milliseconds — the person's own; never below 0. */
  stepDelay: number;
  setStepDelay: (ms: number) => void;
  /** Opens the area on `tests`: the canvas in preview, the author's state kept to put back. */
  enter: (tests: SpaceTests) => void;
  leave: () => void;
  /** The list as saved again — after the area's own save, or another's. */
  load: (tests: SpaceTests) => void;
  /** Opens a test: on its page and device, as a new visitor. */
  select: (id: string) => void;
  /** Back to the list; what was not saved of the test open is let go. */
  close: () => void;
  /** A new test, recorded from the start on `page`. */
  start: (page: string) => void;
  /** A test written already — one suggested — opened to be played and kept: not saved until it is. */
  adopt: (test: E2eTest) => void;
  edit: (flow: E2eTest) => void;
  /** Writes a step at the end of the test open. */
  add: (step: E2eStep) => void;
  /** Records what is done on the page from where the test leaves it: its steps are played first. */
  record: (on: boolean) => void;
  /** Picks an element of the page, where the test leaves it, to check. */
  check: (on: boolean) => void;
  offer: (offered: OfferedChecks) => void;
  /** Adds one of the checks proposed. */
  accept: (check: E2eExpectation) => void;
  /** Plays the test open from its start: held before its first step when `stepping`, after step `until` when given. */
  play: (options?: { stepping?: boolean; until?: number }) => void;
  /** Plays every test in turn — or only those of `only`, by id: the ones a filter shows. */
  playAll: (only?: readonly string[]) => void;
  /** Plays a test from its row, the list still shown: after those pressed before it, with no pause between steps. */
  playListed: (id: string) => void;
  /** Stops one of the tests played in turn, or takes it out of those waiting: the rest go on. */
  stopListed: (id: string) => void;
  /** How the server played them: what the list and each test say from now on. */
  report: (results: readonly TSpaceE2eResult[]) => void;
  /** What the list last said of the plays, forgotten: a run on the server is about to speak for them. */
  forgetStates: () => void;
  pause: () => void;
  resume: () => void;
  next: () => void;
  stop: () => void;
  /** Lights the element a step names on the page — or none. */
  point: (step: E2eStep | undefined) => void;
  save: () => Promise<string | undefined>;
  discard: () => void;
  remove: (id: string) => Promise<string | undefined>;
  /** The canvas the area plays and records in: the builder's iframe, handed over as it mounts. */
  attach: (iframe: HTMLIFrameElement | null) => void;
};

const TestStudioContext = createContext<TestStudioValue>({
  active: false,
  settling: false,
  tests: {},
  dirty: false,
  mode: 'idle',
  paused: false,
  checking: false,
  plays: [],
  pictures: [],
  allPictures: {},
  look: () => undefined,
  states: {},
  stepPlays: {},
  canvasKey: 0,
  stepDelay: STEP_DELAY_MS,
  setStepDelay: () => undefined,
  enter: () => undefined,
  leave: () => undefined,
  load: () => undefined,
  select: () => undefined,
  close: () => undefined,
  start: () => undefined,
  adopt: () => undefined,
  edit: () => undefined,
  add: () => undefined,
  record: () => undefined,
  check: () => undefined,
  offer: () => undefined,
  accept: () => undefined,
  play: () => undefined,
  playAll: () => undefined,
  playListed: () => undefined,
  stopListed: () => undefined,
  report: () => undefined,
  forgetStates: () => undefined,
  pause: () => undefined,
  resume: () => undefined,
  next: () => undefined,
  stop: () => undefined,
  point: () => undefined,
  save: () => Promise.resolve(undefined),
  discard: () => undefined,
  remove: () => Promise.resolve(undefined),
  attach: () => undefined
});

export default TestStudioContext;
