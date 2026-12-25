import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import ViewSection from '@pmodules/App/components/ViewSection';

import type { SuggestedTest } from '@plitzi/sdk-authoring';
import type { E2eTest } from '@plitzi/sdk-shared';

export type SuggestedTestsProps = {
  suggested: readonly SuggestedTest[];
  onOpen: (test: E2eTest) => void;
};

const ICONS: Record<SuggestedTest['about'], string> = {
  pages: 'fa-regular fa-file',
  form: 'fa-solid fa-rectangle-list',
  access: 'fa-solid fa-lock'
};

const SuggestedRow = ({ about, why, test, onOpen }: SuggestedTest & Pick<SuggestedTestsProps, 'onOpen'>) => {
  const handleOpen = useCallback(() => onOpen(test), [onOpen, test]);

  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <i className={`${ICONS[about]} text-ui-fg-subtle w-4 shrink-0 text-center text-xs`} aria-hidden />
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <span className="text-ui-fg truncate text-sm font-medium">{test.title}</span>
        <span className="text-ui-fg-subtle truncate text-xs">{why}</span>
      </div>
      <Button size="xs" intent="secondary" aria-label={`Open the suggested test “${test.title}”`} onClick={handleOpen}>
        Try it
      </Button>
    </li>
  );
};

/** Tests the space should have, read off its pages: each opens written already, to be played and kept. */
const SuggestedTests = ({ suggested, onOpen }: SuggestedTestsProps) => (
  <ViewSection
    id="suggested-tests"
    title="Suggested"
    description="Already written from your pages. Try one, then save it or add to it."
    rows
  >
    <ul className="divide-ui-line flex flex-col divide-y">
      {suggested.map(each => (
        <SuggestedRow key={each.test.id} {...each} onOpen={onOpen} />
      ))}
    </ul>
  </ViewSection>
);

export default SuggestedTests;
