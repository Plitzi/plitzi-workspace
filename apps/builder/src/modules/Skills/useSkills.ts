import { useCallback, useMemo } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { samePart } from './helpers';

import type { InstructionsFiles } from './helpers';
import type { InstructionsDraft, InstructionsSaveResult } from '@plitzi/sdk-shared/instructions';
import type { BuilderMutationsMap } from '@plitzi/sdk-shared/network';

export type SkillsChange = {
  /** The part this change is about: the notes, or one skill. */
  isPart: (file: string) => boolean;
  /** The files it was made from: the part changed by somebody else since is said, never overwritten unseen. */
  from: InstructionsFiles;
  apply: (files: InstructionsFiles) => Record<string, string>;
};

const saveResultOf = (
  answer: BuilderMutationsMap['SpaceSaveInstructions'] | undefined
): InstructionsSaveResult | undefined => {
  if (!answer) {
    return undefined;
  }

  if (answer.ok && answer.version) {
    return { ok: true, version: answer.version };
  }

  return answer.refusal ? { ok: false, refusal: answer.refusal } : { ok: false, problems: answer.problems };
};

const CHANGED_ELSEWHERE: InstructionsSaveResult = {
  ok: false,
  refusal: {
    status: 409,
    limit: 'version',
    error: 'Somebody else changed this while you were writing. Save again to keep yours, or discard to see theirs.'
  }
};

/**
 * What the space tells its agents, and saving a part of it — through the operation a project's `plitzi space push` ends
 * in too. It is saved whole over the copy it was read at: when another part changed since, this change is made again on
 * the newer copy; when this same part did, the person decides.
 */
const useSkills = () => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { data, error, isLoading, mutate } = useGraphQL('SpaceInstructions', answer => answer?.SpaceInstructions);

  const save = useCallback(
    async ({ isPart, from, apply }: SkillsChange): Promise<InstructionsSaveResult | undefined> => {
      const over = async (draft: InstructionsDraft) =>
        samePart(from, draft.files, isPart)
          ? saveResultOf(
              (await mutateNetwork('SpaceSaveInstructions', { files: apply(draft.files), base: draft.version })).result
            )
          : CHANGED_ELSEWHERE;

      if (!data) {
        return undefined;
      }

      const result = await over(data);
      if (result?.ok) {
        await mutate();

        return result;
      }

      if (!result || !('refusal' in result)) {
        return result;
      }

      const newer = (await mutate())?.SpaceInstructions;
      if (!newer || newer.version === data.version) {
        return result;
      }

      const again = await over(newer);
      if (again?.ok) {
        await mutate();
      }

      return again;
    },
    [data, mutate, mutateNetwork]
  );

  return useMemo(() => ({ draft: data, error: error?.message ?? '', isLoading, save }), [data, error, isLoading, save]);
};

export default useSkills;
