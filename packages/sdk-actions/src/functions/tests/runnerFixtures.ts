import type { FunctionInvocation, FunctionLimits } from '@plitzi/sdk-shared/functions';

/** What the runner service's tests share: the secret both ends hold, limits that let a probe run, and one probe. */
export const SECRET = 'a-runner-secret-of-at-least-32-characters';

export const LIMITS: FunctionLimits = { cpuMs: 1000, wallMs: 5000, memoryMb: 64, outputBytes: 100_000, calls: 20 };

export const invocation: Extract<FunctionInvocation, { kind: 'task' }> = {
  kind: 'task',
  name: 'probe.run',
  params: {},
  context: { spaceId: 3, environment: 'main', runId: 'run-1', trigger: 'call', callerId: 'ip:1' }
};
