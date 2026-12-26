/**
 * How a space's own tests stand against one exact content of it — a version, the draft as it is saved, a branch joined
 * with the draft —: what a publish and a merge wait for, and what a version says of itself.
 */

export const TESTS_STANDING_STATES = ['none', 'unplayed', 'playing', 'passed', 'failed', 'notRun'] as const;

/**
 * `none`: the space keeps no tests, nothing to wait for. `unplayed`: its journeys were not played on this content yet.
 * `notRun`: they could not be played, with why (`notRun`) — never taken as passed.
 */
export type TestsStandingState = (typeof TESTS_STANDING_STATES)[number];

/** One test that does not pass, as a person reads it: which, and what it said. */
export type TestFailure = {
  /** None for a test written wrong, which names itself in what it says. */
  id?: string;
  title: string;
  said: string;
};

export type TestsStanding = {
  state: TestsStandingState;
  /** The tests the content keeps: its element checks and its journeys. */
  total: number;
  /** Its journeys, and how many of them ended so far. */
  journeys: number;
  played: number;
  failures: TestFailure[];
  /** Why the journeys could not be played (`notRun`). */
  notRun?: string;
  /** When it was settled, or began to play, in milliseconds. */
  at?: number;
};

/** What a standing is asked of, and answered: the content by its print, the same for the same content anywhere. */
export type TestsStandingAnswer = {
  print: string;
  standing: TestsStanding;
  /**
   * The domains that show a new version of the environment asked about as soon as it is saved: saving one there is
   * publishing it, held to the tests as a publish is.
   */
  followers: string[];
};

/**
 * Why a publish, a version saved where a domain follows the latest, or a merge was stopped by the space's tests: they
 * are playing still, one does not pass, or they could not be played. Whoever may do it goes on by writing why.
 */
export const TESTS_GATE_CODES = ['SPACE_TESTS_PLAYING', 'SPACE_TESTS_FAILED', 'SPACE_TESTS_NOT_RUN'] as const;

export type TestsGateCode = (typeof TESTS_GATE_CODES)[number];
