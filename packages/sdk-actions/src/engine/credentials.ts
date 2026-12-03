import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { SpaceAdapter, SpaceCredential } from '@plitzi/sdk-kernel/types';

/**
 * The kinds of a space's credentials each use may read. The deployment says what a credential is (`space.credential`,
 * `{ kind, values }`); which of them reaches what is the platform's, in one place: a connector's manifest names an
 * endpoint its author chose, so it reads only what an author made (`custom`) — never the space's mail server or payment
 * account; a run reads those too, as `email.send` and the plans' tasks do, but never the deployment's own (a deploy
 * provider's token, say).
 */
export const CREDENTIAL_KINDS = {
  connector: ['custom'],
  action: ['custom', 'smtp', 'stripe', 'paypal', 'paddle']
} as const satisfies Record<string, readonly string[]>;

export type CredentialUse = keyof typeof CREDENTIAL_KINDS;

const WHO: Record<CredentialUse, string> = { connector: 'a connector', action: 'an action' };

const isCredential = (value: unknown): value is SpaceCredential =>
  isRecord(value) &&
  typeof value.kind === 'string' &&
  isRecord(value.values) &&
  Object.values(value.values).every(field => typeof field === 'string');

/**
 * A space's credentials as `use` reads them: the values of one of a kind it may read, none of one the space has not
 * got, and a refusal — naming its kind and what `use` reads — of any other. None at all where the deployment keeps no
 * credentials.
 */
export const credentialReader = (
  find: SpaceAdapter['credential'],
  use: CredentialUse
): ((spaceId: number, identifier: string) => Promise<Record<string, string> | undefined>) | undefined => {
  if (!find) {
    return undefined;
  }

  const kinds: readonly string[] = CREDENTIAL_KINDS[use];

  return async (spaceId, identifier) => {
    const found: unknown = await find(spaceId, identifier);
    if (found === undefined || found === null) {
      return undefined;
    }

    if (!isCredential(found)) {
      throw new Error(
        `space.credential answered credential "${identifier}" in no shape it reads: { kind, values } — values are text by name`
      );
    }

    if (!kinds.includes(found.kind)) {
      throw new Error(
        `Credential "${identifier}" is a ${found.kind} credential: ${WHO[use]} reads only ${kinds.join(', ')} ones`
      );
    }

    return found.values;
  };
};
