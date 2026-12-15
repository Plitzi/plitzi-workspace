import { describe, expect, it } from 'vitest';

import { activityLine } from './describe';

describe('activityLine', () => {
  it('says who changed the draft, through what, and the first thing the change did', () => {
    expect(
      activityLine({
        kind: 'change',
        at: 0,
        seq: 41,
        document: 'schema',
        author: { userId: 3, name: 'ana' },
        origin: 'builder',
        summary: 'Changed the content of text “hero”\nAdded button “cta” to “hero”',
        touched: ['hero', 'cta']
      })
    ).toBe('ana in the builder, schema #41: Changed the content of text “hero” (+1 more)');
  });

  it('says a change made on a branch where it was made', () => {
    expect(
      activityLine({
        kind: 'change',
        at: 0,
        seq: 2,
        branch: 'spring-menu',
        document: 'schema',
        author: { userId: 3, name: 'ana' },
        origin: 'builder',
        summary: 'Added button “cta” to “hero”',
        touched: ['cta']
      })
    ).toBe('ana in the builder on the branch spring-menu, schema #2: Added button “cta” to “hero”');
  });

  // A merge recorded once, by whoever merged: the people and agents who made the branch's changes went unnamed.
  it('says what a merge brought from the branch, and whose', () => {
    const inherited = (seq: number, name: string, userId: number) => ({
      seq,
      at: 0,
      author: { userId, name },
      origin: 'builder' as const,
      summary: 'Changed the content of text “hero”'
    });

    expect(
      activityLine({
        kind: 'change',
        at: 0,
        seq: 9,
        document: 'schema',
        author: { userId: 1, name: 'carla' },
        origin: 'builder',
        reason: 'Merge of the branch menu',
        summary: 'Changed the content of text “hero”',
        touched: ['hero'],
        inherits: {
          branch: 'menu',
          changes: [inherited(1, 'ana', 3), inherited(2, 'bruno', 4), inherited(3, 'ana', 3)],
          more: 2
        }
      })
    ).toBe(
      'carla in the builder, schema #9: Changed the content of text “hero” — “Merge of the branch menu” — brings 5 changes of the branch menu, by ana, bruno'
    );
  });

  it('names an agent by its application, for the member it writes for — never a builder tab by its id', () => {
    const change = {
      kind: 'change' as const,
      at: 0,
      seq: 3,
      document: 'schema' as const,
      author: { userId: 3, name: 'ana' },
      summary: 'Changed content of heading “hero”',
      touched: ['hero']
    };

    expect(activityLine({ ...change, origin: 'mcp', client: 'Claude' })).toBe(
      'Claude for ana over the MCP, schema #3: Changed content of heading “hero”'
    );
    expect(activityLine({ ...change, origin: 'builder', client: 'd31cac71' })).toBe(
      'ana in the builder, schema #3: Changed content of heading “hero”'
    );
  });

  it('says why an agent made a change, when it said what the person asked for', () => {
    expect(
      activityLine({
        kind: 'change',
        at: 0,
        seq: 4,
        document: 'schema',
        author: { userId: 3, name: 'ana' },
        origin: 'mcp',
        client: 'Claude',
        reason: 'Warmer hero for spring',
        summary: 'Changed content of heading “hero”',
        touched: ['hero']
      })
    ).toBe('Claude for ana over the MCP, schema #4: Changed content of heading “hero” — “Warmer hero for spring”');
  });

  it('names nobody as somebody, and a change with no summary as a change', () => {
    expect(
      activityLine({
        kind: 'change',
        at: 0,
        seq: 1,
        document: 'style',
        author: { userId: null, name: '' },
        origin: 'system',
        summary: '',
        touched: []
      })
    ).toBe('somebody by the platform, style #1: changed it');
  });

  it('says a publish in the words the space’s log has it', () => {
    expect(
      activityLine({
        kind: 'publish',
        at: 0,
        author: { userId: 3, name: 'ana' },
        what: 'deployment',
        environment: 'production',
        message: 'Space deployed to production environment by ana'
      })
    ).toBe('Space deployed to production environment by ana');
  });

  it('says why an action failed or was refused', () => {
    expect(
      activityLine({ kind: 'action', at: 0, actionId: 'signup', trigger: 'call', status: 'failed', error: 'SMTP down' })
    ).toBe('action signup (call) failed: SMTP down');
    expect(
      activityLine({
        kind: 'action',
        at: 0,
        actionId: 'hook',
        trigger: 'webhook',
        status: 'refused',
        reason: 'signature'
      })
    ).toBe('action hook (webhook) refused: signature');
  });

  it('says an access given or taken as the audit log says it', () => {
    expect(
      activityLine({
        kind: 'access',
        at: 0,
        author: { userId: 3, name: 'ana' },
        action: 'space.guest.add',
        target: 'bob@example.com',
        role: 'Editor',
        message: 'ana gave bob@example.com access as Editor'
      })
    ).toBe('ana gave bob@example.com access as Editor');
  });
});
