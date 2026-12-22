/** What a file Plitzi keeps for a space is: its functions as written and as built, its runtime, data, sources, deploys. */
export type SpaceStorageKind = 'functions-source' | 'functions-bundle' | 'runtime' | 'data' | 'source' | 'deploy';

/** The server code Plitzi keeps for a space, and how much its plan includes: in bytes, each file counted once. */
export type SpaceStorage = {
  used: number;
  /** 0 on a plan without storage. */
  included: number;
  /** The plan, as it is called. */
  plan: string;
  /** What it holds, the heaviest first. */
  parts: { kind: SpaceStorageKind; bytes: number }[];
  /** The next plan that includes more; none on the largest. */
  more: { requires: string; included: number; upgradeUrl: string } | null;
  /** When it goes out of reach, in unix seconds: only for a space whose plan ended. */
  closesAt: number | null;
  /** That day passed: nothing is read nor kept until a plan is taken again. Nothing was deleted. */
  closed: boolean;
};

export type SpaceStorageItemGroup = 'draft' | 'version' | 'plugin' | 'source' | 'deploy';

/** Something the storage keeps files for. */
export type SpaceStorageItem = {
  id: string;
  group: SpaceStorageItemGroup;
  /** The environment a version or a deploy is of. */
  environment: string | null;
  label: string;
  detail: string;
  /** When it was made, in unix seconds. */
  at: number | null;
  /** Why it may not be removed; null for what may. */
  heldBy: string | null;
  /** Where in the builder what holds it is changed; null when nowhere does, or it may go. */
  place: 'domains' | 'reviews' | null;
};

/** The items, and the files they name: one is freed when every item that names it is gone. */
export type SpaceStorageItems = {
  items: SpaceStorageItem[];
  files: { kind: SpaceStorageKind; bytes: number; items: string[] }[];
};

export type SpaceStorageCleanup = {
  removed: string[];
  /** Bytes the space has back. */
  freed: number;
  /** What was asked to go and stayed, and why. */
  kept: { id: string; why: string }[];
};
