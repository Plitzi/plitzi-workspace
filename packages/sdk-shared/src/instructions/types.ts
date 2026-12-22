import type { DataProblem } from '../types';

/**
 * A space's own instructions for the agents that work on it, as everything outside the platform sees them — the builder
 * that writes them, the MCP and the CLI that hand them over: Markdown files, saved whole, never served to a visitor.
 */
export type InstructionsDraft = {
  /** `{ "AGENTS.md": "…", "skills/tone/SKILL.md": "…" }`. */
  files: Record<string, string>;
  /** Hand it back as `base` when saving: instructions that moved on since are refused rather than overwritten. */
  version: string;
};

/** One reason they were not saved, by the file it is about. */
export type InstructionsProblem = DataProblem;

export type InstructionsRefusal = { status: number; error: string; limit: 'version' };

export type InstructionsSaveResult =
  | { ok: true; version: string }
  | { ok: false; problems: InstructionsProblem[] }
  | { ok: false; refusal: InstructionsRefusal };

/** A skill as a person writes it: what it is called, when an agent reaches for it, and what it then does. */
export type SkillText = { name: string; description: string; body: string };

/** A skill of the space, with the files it sends an agent to. */
export type SpaceSkill = SkillText & {
  /** Its `SKILL.md`, by its path in the instructions. */
  file: string;
  /** Its other files, by their path inside the skill (`references/prices.md`). */
  references: string[];
};
