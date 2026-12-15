import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

/** The branch this builder works on, by its name — none on the draft. */
const useWorkingBranch = (): string | undefined => {
  const { place } = useBuilderNetwork();

  return place.branch;
};

export default useWorkingBranch;
