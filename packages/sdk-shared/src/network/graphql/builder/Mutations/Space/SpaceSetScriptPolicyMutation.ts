import type { SpaceScriptPolicy } from '../../../../../types';

export type TSpaceSetScriptPolicyMutation = { scriptPolicy: SpaceScriptPolicy | null };

/** The space's script policy on every host but a domain that says its own; none gives it back to the server's. */
const SpaceSetScriptPolicyMutation = /* GraphQL */ `
  mutation SpaceSetScriptPolicyMutation($scriptPolicy: String) {
    SpaceSetScriptPolicy(scriptPolicy: $scriptPolicy)
  }
`;

export default SpaceSetScriptPolicyMutation;
