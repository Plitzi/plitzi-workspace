import { branchNameOf, isBranchDocumentsKey } from '@plitzi/sdk-shared/branches';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

/** The branch this builder works on, by its name — none on the draft. */
const useWorkingBranch = (): string | undefined => {
  const { environment } = useBuilderNetwork();

  return isBranchDocumentsKey(environment) ? branchNameOf(environment) : undefined;
};

export default useWorkingBranch;
