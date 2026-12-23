import { use, useEffect, useMemo, useState } from 'react';

import { isIncluded, mayDo } from '@plitzi/sdk-shared/network';
import { platformFetch } from '@pmodules/Network/helpers/platformVersion';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import BranchHoldContext from '@pmodules/Reviews/BranchHoldContext';

import type { TCapability, TSpaceAccess, TSpaceEntitlements } from '@plitzi/sdk-shared/network';

/** What the server answered of a space: its plan, and what the person's role there allows. */
type SpaceAnswer = { entitlements?: TSpaceEntitlements; access?: TSpaceAccess };

/**
 * Read once per space and kept: a plan changes when someone pays, and the server refuses whatever the builder believed
 * in the meantime — this only decides what is shown locked before anyone runs into the refusal.
 */
const asked = new Map<string, Promise<SpaceAnswer>>();

/** The answers that came, so what mounts later starts from them: a panel opened by a reader asked what they may not. */
const answers = new Map<string, SpaceAnswer>();

const fetchAnswer = async (url: string, userKey: string): Promise<SpaceAnswer> => {
  try {
    const response = await platformFetch(url, { credentials: 'include', headers: { 'plitzi-access-token': userKey } });
    if (!response.ok) {
      return {};
    }

    // The server's JSON, read as the contract it answers; each field is checked where it is used (`isIncluded`, `mayDo`).
    return (await response.json()) as SpaceAnswer;
  } catch {
    // A server that answers none — self-hosted, or unreachable for a moment — means everything is included and allowed.
    return {};
  }
};

/** The space's answer, asked once per space and shared by every hook below; none until it comes. */
const useSpaceAnswer = (): SpaceAnswer | undefined => {
  const { server, userKey, webId } = useBuilderNetwork();
  const url = server.apiServer && webId ? `${server.apiServer}/spaces/${webId}/entitlements` : '';
  const [answer, setAnswer] = useState(() => answers.get(url));

  useEffect(() => {
    if (!url) {
      return;
    }

    const pending = asked.get(url) ?? fetchAnswer(url, userKey);
    asked.set(url, pending);
    let current = true;
    void pending.then(next => {
      answers.set(url, next);
      if (current) {
        setAnswer(next);
      }
    });

    return () => {
      current = false;
    };
  }, [url, userKey]);

  return answer;
};

/** What writes a branch's documents: none of it is offered while a review holds the branch (`BranchHoldContext`). */
const BRANCH_WRITES: ReadonlySet<string> = new Set(['spaceUpdate', 'spaceContent', 'spaceTests']);

/**
 * What the person's role on the space allows: the builder offers that and nothing the server would refuse —
 * everything, until the server says otherwise.
 */
export const useSpaceAccess = () => {
  const answer = useSpaceAnswer();
  const access = answer?.access;
  const { review: holding } = use(BranchHoldContext);

  return useMemo(
    () => ({
      access,
      /** The review the branch this builder is on waits for: read only until it is decided. */
      holding,
      may: (permission: string): boolean => !(holding && BRANCH_WRITES.has(permission)) && mayDo(access, permission),
      /**
       * Whether to ask the server for what only this permission reads: once the role is known to allow it. Asked under
       * {@link may}, each person whose role does not was answered 403 as the builder opened.
       */
      reads: (permission: string): boolean => answer !== undefined && mayDo(access, permission)
    }),
    [access, answer, holding]
  );
};

/** What the space's plan includes, and the way to what it does not. Everything, until the server says otherwise. */
const useSpaceEntitlements = () => {
  const entitlements = useSpaceAnswer()?.entitlements;

  return useMemo(
    () => ({
      entitlements,
      included: (capability: string): boolean => isIncluded(entitlements, capability),
      /** What the plan says of a capability it does not include: its words, the plan that does and the link. */
      locked: (capability: string): TCapability | undefined => {
        const said = entitlements?.capabilities[capability];

        return said && !said.included ? said : undefined;
      }
    }),
    [entitlements]
  );
};

export default useSpaceEntitlements;
