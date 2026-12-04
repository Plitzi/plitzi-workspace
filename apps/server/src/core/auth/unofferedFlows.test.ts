import { describe, expect, it } from 'vitest';

import { unofferedFlowsOf } from './unofferedFlows';

/** A space's pages as a document holds them: flows whose steps post to the server's `/auth` flows. */
const space = {
  schema: {
    flat: {
      forgot: { flows: [[{ action: 'webHook', params: { url: '/auth/forgot-password', method: 'post' } }]] },
      reset: { flows: [[{ action: 'webHook', params: { url: '/auth/reset-password?from=mail' } }]] },
      signup: { flows: [[{ action: 'webHook', params: { url: '/auth/signup' } }]] },
      text: { attributes: { content: 'Read /auth/forgot-password in our docs' } }
    }
  }
};

/**
 * Turnero's pages asked for a password reset the server did not offer, and its page told a person a link was on its
 * way: the server says so as it starts, naming each address and what the accounts lack.
 */
describe('the account flows a space asks for that this server does not offer', () => {
  it('are each address its pages post to whose flow is off, with why', () => {
    const found = unofferedFlowsOf(space, { passwordReset: false, signup: true });

    expect(found.map(each => each.path)).toEqual(['/auth/forgot-password', '/auth/reset-password']);
    expect(found[0]?.why).toContain('accounts.recovery');
  });

  it('are none where every flow asked for is offered, or under another base', () => {
    expect(unofferedFlowsOf(space, { passwordReset: true, signup: true })).toEqual([]);
    expect(unofferedFlowsOf(space, { passwordReset: false }, '/account')).toEqual([]);
  });
});
