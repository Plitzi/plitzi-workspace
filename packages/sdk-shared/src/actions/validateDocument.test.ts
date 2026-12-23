import { describe, expect, it } from 'vitest';

import { validateActionDocument } from './validateDocument';

/** A trigger STEP, which is where what-starts-it, who-may and with-what all live now. */
const trigger = (action: string, params: Record<string, unknown> = {}, afterNode = 'ret') => ({
  id: 'start',
  type: 'trigger',
  action,
  params,
  afterNode
});

/** Flat and stringy, as the flow editor writes them: a select for access, JSON for the input contract. */
const callTrigger = (params: Record<string, unknown> = {}, afterNode = 'ret') =>
  trigger('call', { access: 'session', input: '{"amount":{"type":"number","required":true}}', ...params }, afterNode);

const document = (overrides: Record<string, unknown> = {}) => ({
  name: 'Send quote',
  enabled: true,
  output: { total: { type: 'number' } },
  nodes: {
    start: callTrigger(),
    ret: { id: 'ret', type: 'task', action: 'flow.output', params: { values: '{}' } }
  },
  ...overrides
});

const messages = (issues: { message: string }[]) => issues.map(issue => issue.message).join(' | ');

describe('validateActionDocument', () => {
  it('accepts a document the runner can execute', () => {
    const report = validateActionDocument(document());

    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  it('refuses fields kept as an object, which the runner would read as none at all', () => {
    const report = validateActionDocument(
      document({
        nodes: { ...document().nodes, start: callTrigger({ input: { amount: { type: 'number' } } }) }
      })
    );

    expect(messages(report.errors)).toContain('must be JSON text, not an object');
  });

  describe('the undo a failed run jumps to', () => {
    const step = (id: string, action: string, afterNode = '') => ({ id, type: 'task', action, params: {}, afterNode });
    const flow = (...chain: [string, string][]) =>
      document({
        nodes: {
          start: { ...callTrigger(), afterNode: chain[0][0] },
          ...Object.fromEntries(chain.map(([id, action], index) => [id, step(id, action, chain[index + 1]?.[0])]))
        }
      });

    it('accepts an answer, then On Failure, then the steps that give back what was done', () => {
      const report = validateActionDocument(
        flow(['take', 'kv.increment'], ['ret', 'flow.output'], ['undo', 'flow.onFailure'], ['giveBack', 'kv.increment'])
      );

      expect(report.errors).toEqual([]);
      expect(report.warnings).toEqual([]);
    });

    it('refuses an answer after On Failure, and a second place for the undo to begin', () => {
      const report = validateActionDocument(
        flow(['take', 'kv.increment'], ['undo', 'flow.onFailure'], ['again', 'flow.onFailure'], ['ret', 'flow.output'])
      );

      expect(messages(report.errors)).toContain('answers a run that has already failed');
      expect(messages(report.errors)).toContain('a second one');
    });

    it('says when there is nothing to undo, or nothing that undoes it', () => {
      const first = validateActionDocument(flow(['undo', 'flow.onFailure'], ['giveBack', 'kv.increment']));
      const last = validateActionDocument(flow(['take', 'kv.increment'], ['undo', 'flow.onFailure']));

      expect(messages(first.warnings)).toContain('nothing can fail');
      expect(messages(last.warnings)).toContain('undoes nothing');
    });

    it('keeps `failure` for the run to publish', () => {
      const report = validateActionDocument(flow(['failure', 'kv.increment'], ['ret', 'flow.output']));

      expect(messages(report.errors)).toContain('"failure" is what the run itself publishes');
    });
  });

  // The step caps it: a flow written to wait 15 s ran on after 5, and a test of a run's time limit finished.
  // A warning, never an error: the same check is what a server runs a stored document by, and an error stopped an action
  // saved with a long delay from running at all.
  it('warns of a delay written longer than a step waits, and still runs it, capped', () => {
    const withDelay = (milliseconds: unknown) =>
      validateActionDocument(
        document({
          nodes: {
            start: callTrigger({}),
            wait: { id: 'wait', type: 'task', action: 'flow.delay', params: { milliseconds }, afterNode: 'ret' },
            ret: { id: 'ret', type: 'task', action: 'flow.output', params: { values: '{}' } }
          }
        })
      );
    const long = withDelay('15000');

    expect(long.valid).toBe(true);
    expect(messages(long.warnings)).toContain('this step waits 15000 ms, and a step waits at most 5000 ms');
    expect(withDelay(5000).valid).toBe(true);
    expect(withDelay('{{ input.wait }}').valid).toBe(true);
  });

  it('refuses anything that is not a document', () => {
    expect(validateActionDocument(undefined).valid).toBe(false);
    expect(validateActionDocument('nope').valid).toBe(false);
    expect(validateActionDocument([]).valid).toBe(false);
  });

  it('requires a way in', () => {
    const report = validateActionDocument(
      document({ nodes: { ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} } } })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('no way in');
  });

  it('requires access on the trigger rather than guessing it', () => {
    const report = validateActionDocument(
      document({ nodes: { start: trigger('call', {}), ret: { id: 'ret', type: 'task', action: 'flow.output' } } })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('must say who may start a run');
  });

  it('requires role access to name permissions', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger({ access: 'role', permissions: '' }),
          ret: { id: 'ret', type: 'task', action: 'flow.output' }
        }
      })
    );

    expect(messages(report.errors)).toContain('at least one permission');
  });

  /** A clock is not a caller. Asking a schedule for an access rule only invites one that means nothing. */
  it('asks a schedule for a cron and not for access', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('schedule', { cron: '0 6 * * *' }),
          ret: { id: 'ret', type: 'task', action: 'flow.output' }
        }
      })
    );

    expect(report.valid).toBe(true);
  });

  it('refuses a cron this server could never fire', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('schedule', { cron: 'every morning' }),
          ret: { id: 'ret', type: 'task', action: 'flow.output' }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('would never fire');
  });

  /** Two ways into one action, each on its own terms — the thing a single document-level access rule could not
   *  express: the webhook is gated on its signature while the page call still needs a session. */
  it('accepts several triggers, each with its own access', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          onCall: { ...callTrigger(), id: 'onCall', afterNode: 'ret', flowId: 'a' },
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {}, flowId: 'a' },
          onHook: {
            ...trigger('webhook', {
              access: 'public',
              signatureCredential: 'stripe',
              signatureHeader: 'x-sig'
            }),
            id: 'onHook',
            afterNode: 'count',
            flowId: 'b'
          },
          count: { id: 'count', type: 'task', action: 'kv.increment', params: {}, flowId: 'b' }
        }
      })
    );

    expect(report.valid).toBe(true);
    expect(report.warnings).toEqual([]);
  });

  it('refuses two triggers of the same kind, which would make the entry point a matter of key order', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          onCall: { ...callTrigger(), id: 'onCall', afterNode: 'ret' },
          alsoCall: { ...callTrigger(), id: 'alsoCall', afterNode: 'ret' },
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('2 "call" triggers');
  });

  // The rule the whole validator exists for: a client step in a server flow is shaped correctly and can never run.
  it('refuses a browser step inside a server flow', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger(),
          set: { id: 'set', type: 'globalCallback', action: 'setState' }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('cannot run on the server');
  });

  it('refuses a step that does not name a task', () => {
    const report = validateActionDocument(
      document({
        nodes: { start: callTrigger(), ret: { id: 'ret', type: 'task', action: 'notATask' } }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('<namespace>.<action>');
  });

  it('refuses a step chained to one that is not there', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger(),
          ret: { id: 'ret', type: 'task', action: 'flow.output', afterNode: 'ghost' }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('not a step here');
  });

  it('warns about a step no trigger reaches', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger(),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} },
          orphan: { id: 'orphan', type: 'task', action: 'kv.set', params: {} }
        }
      })
    );

    expect(report.valid).toBe(true);
    expect(messages(report.warnings)).toContain('never runs');
  });

  it('warns about a webhook anyone can call unsigned', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', { access: 'public' }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid).toBe(true);
    expect(messages(report.warnings)).toContain('unsigned requests');
  });

  /**
   * Naming the credential is the whole of turning verification on, so a webhook is either signed or it is not —
   * there is no half-filled state left to refuse. It used to be a JSON object the editor offered by default with
   * an empty `credential` in it, which meant picking the webhook trigger produced an error before anyone had
   * typed a thing.
   */
  it('warns rather than refuses when a webhook names no credential', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', { access: 'public', signatureHeader: 'x-sig' }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid, 'a webhook nobody has signed yet cannot be saved').toBe(true);
    expect(messages(report.warnings)).toContain('accepts unsigned requests');
  });

  /** What the editor used to offer by default, never filled in: it verified nothing then and verifies nothing
   *  now, so it is the ordinary unsigned case — not an error about a field the editor no longer shows. */
  it('treats a leftover signature check that named no credential as simply unsigned', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', {
            access: 'public',
            verify: '{"type":"hmac","header":"x-signature","algorithm":"sha256","credential":""}'
          }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid, 'an author was blocked by a field the editor does not show').toBe(true);
    expect(messages(report.warnings)).toContain('accepts unsigned requests');
  });

  /** One that DID name a credential is a different thing entirely: that endpoint was protected, and reading it as
   *  unsigned would make it public with nothing in the document changing. */
  it('refuses a signature check that used to verify something and no longer does', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', {
            access: 'public',
            verify: '{"type":"hmac","header":"x-sig","algorithm":"sha256","credential":"stripe"}'
          }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('nothing reads any more');
  });

  it('warns about an algorithm it does not sign with, because it falls back rather than refusing', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', {
            access: 'public',
            signatureCredential: 'stripe',
            signatureAlgorithm: 'sha512'
          }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(report.valid).toBe(true);
    expect(messages(report.warnings)).toContain('sha256 is used');
  });

  /** A signature over the body alone never gets old, so an age with nothing to measure against expires nothing. */
  it('warns about a tolerance with no timestamp header', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: trigger('webhook', {
            access: 'public',
            signatureCredential: 'stripe',
            signatureToleranceSeconds: '300'
          }),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
        }
      })
    );

    expect(messages(report.warnings)).toContain('expires nothing');
  });

  describe('a call anyone may make, signed out included', () => {
    it('is warned of while nothing limits how often it runs, saying the two ways out', () => {
      const report = validateActionDocument(
        document({
          nodes: {
            start: callTrigger({ access: 'public' }),
            ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
          }
        })
      );

      expect(report.warnings).toMatchObject([
        {
          path: 'nodes.start.params.access',
          message: expect.stringContaining('nothing limits how often') as string,
          hint: expect.stringContaining('flow.rateLimit') as string
        }
      ]);
      expect(report.warnings[0]?.hint).toContain('session');
    });

    it('is a public action as the guide writes one once a flow.rateLimit step runs in its flow', () => {
      const report = validateActionDocument(
        document({
          nodes: {
            start: callTrigger({ access: 'public' }, 'limit'),
            limit: {
              id: 'limit',
              type: 'task',
              action: 'flow.rateLimit',
              params: { bucket: 'contact', limit: '5', windowSeconds: '60', per: 'caller' },
              afterNode: 'ret'
            },
            ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} }
          }
        })
      );

      expect(report.warnings).toEqual([]);
    });

    it('counts only a limit in its own flow: another trigger’s does not hold it back', () => {
      const report = validateActionDocument(
        document({
          nodes: {
            start: callTrigger({ access: 'public' }),
            ret: { id: 'ret', type: 'task', action: 'flow.output', params: {} },
            hook: { id: 'hook', type: 'trigger', action: 'webhook', params: { access: 'public' }, afterNode: 'limit' },
            limit: { id: 'limit', type: 'task', action: 'flow.rateLimit', params: {}, afterNode: 'done' },
            done: { id: 'done', type: 'task', action: 'flow.output', params: {} }
          }
        })
      );

      expect(messages(report.warnings)).toContain('nothing limits how often');
    });
  });

  it('warns when the output step is not the last one', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger(),
          ret: { id: 'ret', type: 'task', action: 'flow.output', params: {}, afterNode: 'after' },
          after: { id: 'after', type: 'task', action: 'kv.set', params: {} }
        }
      })
    );

    expect(report.valid).toBe(true);
    expect(messages(report.warnings)).toContain('run for nothing');
  });

  it('warns when a step reads a credential it never asked for', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: callTrigger(),
          ret: {
            id: 'ret',
            type: 'task',
            action: 'http.request',
            params: { url: 'https://x', headers: '{{ credential.api.token }}' }
          }
        }
      })
    );

    expect(messages(report.warnings)).toContain('resolves to nothing');
  });

  /**
   * The two the runner used to discover instead of the validator: a chain that comes back on itself, and a step
   * that takes a name the run has already published in the scope. Both are documents the editor accepted and the
   * server then failed on, which is the worst place to find either.
   */
  it('refuses a chain that comes back on itself', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: { ...callTrigger(), afterNode: 'a' },
          a: { id: 'a', type: 'task', action: 'kv.set', params: {}, afterNode: 'b' },
          b: { id: 'b', type: 'task', action: 'kv.set', params: {}, afterNode: 'a' }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('never ends');
  });

  it('refuses a step named after something the run itself publishes', () => {
    const report = validateActionDocument(
      document({
        nodes: {
          start: { ...callTrigger(), afterNode: 'input' },
          input: { id: 'input', type: 'task', action: 'flow.output', params: { values: '{}' } }
        }
      })
    );

    expect(report.valid).toBe(false);
    expect(messages(report.errors)).toContain('flow scope');
  });
});
