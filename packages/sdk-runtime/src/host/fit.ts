import { DEFAULT_FUNCTION_ASKED_LIMITS } from '@plitzi/sdk-shared/actions';
import { FUNCTION_SIZES, isFunctionSize } from '@plitzi/sdk-shared/functions';

import { invocationFootprintMb } from '../runner/service';

import type { FunctionsRunnerService } from '../runner/service';
import type { FunctionSize } from '@plitzi/sdk-shared';

/** One of a runtime's functions that it can never run: what one invocation of it holds, past what the runtime has. */
export type SpaceRuntimeUnfit = { name: string; size: FunctionSize; needsMb: number };

/**
 * Whether a runtime can run its own functions at the memory it was given. Each invocation is admitted against what the
 * runtime has with nothing else running (`invocationRoom`), so a function whose invocation holds more is turned away
 * every time — "could never hold it" — however long it waits: no queue makes room the runtime does not have. Said when
 * it starts, so whoever sizes it is told before a visitor finds a function that always fails.
 */
export type SpaceRuntimeFit = {
  /** What it has for invocations with nothing else running, in MB. */
  roomMb: number;
  /** Its functions it can never run, largest first; empty when every one fits. */
  unfit: SpaceRuntimeUnfit[];
  /** The memory, in MB, at which its largest function fits beside what it holds empty: the least its size should give. */
  needsMemoryMb: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The size an asked `limits` names, or the one an invocation is run at when it names none. */
const sizeOf = (limits: unknown, otherwise: FunctionSize): FunctionSize =>
  isRecord(limits) && isFunctionSize(limits.size) ? limits.size : otherwise;

/**
 * The size each of its functions runs at, from what it declares (`describeFunctions`): a task at its own `limits`, its
 * routes and jobs at the definition's, and every one without a size at the default's.
 */
const sizesOf = (functions: Record<string, unknown>): { name: string; size: FunctionSize }[] => {
  const shared = sizeOf(functions.limits, DEFAULT_FUNCTION_ASKED_LIMITS.size);
  const tasks = (Array.isArray(functions.tasks) ? functions.tasks : []).filter(isRecord).map(task => ({
    name: [task.namespace, task.action].filter(part => typeof part === 'string').join('.') || 'a task',
    size: sizeOf(task.limits, shared)
  }));
  const routes =
    Array.isArray(functions.routes) && functions.routes.length > 0 ? [{ name: 'its routes', size: shared }] : [];
  const jobs = isRecord(functions.jobs) ? Object.keys(functions.jobs).map(name => ({ name, size: shared })) : [];

  return [...tasks, ...routes, ...jobs];
};

/** Its functions against what it has for them (`SpaceRuntimeFit`). */
export const fitOf = (
  functions: Record<string, unknown>,
  room: ReturnType<FunctionsRunnerService['invocationRoom']>
): SpaceRuntimeFit => {
  const needs = sizesOf(functions).map(({ name, size }) => ({
    name,
    size,
    needsMb: invocationFootprintMb(FUNCTION_SIZES[size].memoryMb)
  }));
  const largest = Math.max(0, ...needs.map(need => need.needsMb));

  return {
    roomMb: room.roomMb,
    unfit: needs.filter(need => need.needsMb > room.roomMb).sort((a, b) => b.needsMb - a.needsMb),
    needsMemoryMb: room.memoryForMb(largest)
  };
};
