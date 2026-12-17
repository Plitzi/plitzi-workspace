import { connectSpaceSteps } from '../helpers/space';
import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';

/**
 * Which space this connection works on and which others the person has — what an agent answers when asked to work on
 * another. A connection is one space, chosen on Plitzi's consent screen when the person made it: moving it is their
 * reconnection, never a call, so the answer carries the steps to tell them.
 */
export const spacesTool = defineTool({
  name: 'plitzi_spaces',
  title: 'Which space this is',
  description:
    'Which space this connection works on, the person’s other spaces, and the steps to tell them to move it to ' +
    'another — only they can (a connection is one space). Call it when they ask for a space that is not this one.',
  inputShape: {},
  access: 'read',
  documents: false,
  run: async (_input, ctx: ToolContext) => {
    const spaces = ctx.spaces ? await ctx.spaces() : undefined;
    const current = spaces?.find(space => space.current);
    const others = spaces?.filter(space => !space.current) ?? [];

    return {
      ...(current ? { current: { name: current.name, address: current.address } } : {}),
      ...(spaces ? { others: others.map(({ name, address }) => ({ name, address })) } : {}),
      ...(spaces
        ? {}
        : { note: 'This deployment does not list a member’s spaces: ask the person which one they mean.' }),
      toWorkOnAnother: connectSpaceSteps(ctx.client ? { client: ctx.client } : {})
    };
  },
  // A connection with no space: none to name, and connecting one is the same reconnection.
  runPublic: () => ({
    current: null,
    note: 'This connection carries no space: nothing in one can be read or edited from it.',
    toWorkOnAnother: connectSpaceSteps()
  })
});
