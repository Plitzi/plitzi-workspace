/**
 * A space's handover: a version marked delivered — to a client, or to the next person on the project — with notes in
 * plain words of what it brings. The notes start from a draft read off the version (what it brings since the last
 * delivery, who approved it, what is still open), which a person, or an agent for them, rewrites before it is marked
 * delivered — marking it is the person's alone.
 */

/** A version marked delivered, with its notes. */
export type SpaceDelivery = {
  id: string;
  environment: string;
  revision: number;
  notes: string;
  by: { userId: number | null; name: string };
  /** Milliseconds. */
  at: number;
};

/**
 * The notes a delivery of a snapshot starts from: the ones somebody wrote for it (`drafted`: who — and the application
 * they wrote through, an agent's or the CLI's — and when), or, none written, the draft read off the version.
 */
export type DeliveryNotes = { notes: string; drafted?: { by: string; client?: string; at: number } };

/** Who wrote a snapshot's notes, said: `Claude for ana`, or `ana`. */
export const notesWriterOf = ({ by, client }: { by: string; client?: string }): string =>
  client ? `${client} for ${by}` : by;

/** What writing a snapshot's delivery notes did: kept for whoever marks it delivered, or why not. */
export type DeliveryNotesOutcome = { done: true; notes: DeliveryNotes } | { done: false; reason: string };

/**
 * A decision kept with the space, for whoever comes to it later: what was decided, why, who wrote it and when — and,
 * when it is about one, the page or element it concerns. Written by a person, or an agent for one (`client`).
 */
export type DecisionNote = {
  id: string;
  title: string;
  body: string;
  by: { userId: number | null; name: string };
  /** The application an agent wrote it through; none for a person's own. */
  client?: string;
  /** Milliseconds. */
  at: number;
  /** Milliseconds, when it was changed after it was written. */
  updatedAt?: number;
  about?: { pageId?: string; elementId?: string };
};

/** What writing a decision note did: the note as it is kept, or why not. */
export type DecisionWriteOutcome = { done: true; note: DecisionNote } | { done: false; reason: string };

export const DECISION_TITLE_MOST = 120;

export const DECISION_BODY_MOST = 5000;
