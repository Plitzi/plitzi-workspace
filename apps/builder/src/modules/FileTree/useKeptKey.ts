import useWorkingBranch from '@pmodules/Branches/useWorkingBranch';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

/** Where an editor's unsaved work is kept: of this space, and of the branch it is written on. */
const useKeptKey = (editor: string): string => {
  const { webId } = useBuilderNetwork();
  const branch = useWorkingBranch();

  return `${String(webId)}:${branch ?? ''}:${editor}`;
};

export default useKeptKey;
