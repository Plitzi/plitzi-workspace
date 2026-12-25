import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useMemo } from 'react';

import { getPageFullPath } from '@plitzi/sdk-shared/navigation';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Disclosure from '@pmodules/App/components/Disclosure';
import ToolGroup, { ToolButton } from '@pmodules/App/components/ToolGroup';

import { deviceNameOf, DEVICES, tagsOf } from '../../../../helpers';
import TestStudioContext from '../../../../studio/TestStudioContext';
import JourneyTags from '../../../JourneyTags';
import StartState from '../../../StartState';

import type { E2eTest } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

export type TestSettingsProps = {
  test: E2eTest;
  locked: boolean;
  /** Whether what is wrong with the test is fixed here: its page, its device, who it plays as. */
  needsLook: boolean;
};

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-2 px-4 py-2">
    <span className="text-ui-fg-muted text-xs">{label}</span>
    <div className="flex min-w-0 items-center">{children}</div>
  </div>
);

/** Where a test starts, on what, and as whom — folded, as few tests change it, with how it is set beside its name. */
const TestSettings = ({ test, locked, needsLook }: TestSettingsProps) => {
  const { tests, edit, stepDelay, setStepDelay } = use(TestStudioContext);
  const [[pageDefinitions, pageFolders]] = useBuilderStore(['pageDefinitions', 'schema.pageFolders']);
  const pages = useMemo(
    () => Object.keys(pageDefinitions).map(id => getPageFullPath(pageDefinitions, pageFolders, id, true)),
    [pageDefinitions, pageFolders]
  );
  const knownTags = useMemo(() => tagsOf(tests.e2e ?? []).map(each => each.tag), [tests]);

  const handlePage = useCallback((page: string) => edit({ ...test, page }), [edit, test]);

  const handleWidth = useCallback((width: number) => () => edit({ ...test, width }), [edit, test]);

  const handleAs = useCallback(
    (as: string) => {
      const { as: _as, ...rest } = test;
      edit(as ? { ...rest, as } : rest);
    },
    [edit, test]
  );

  const handleGiven = useCallback(
    (state: Record<string, unknown> | undefined) => {
      const { given: _given, ...rest } = test;
      edit(state ? { ...rest, given: { state } } : rest);
    },
    [edit, test]
  );

  const handleTags = useCallback(
    (tags: string[] | undefined) => {
      const { tags: _tags, ...rest } = test;
      edit(tags ? { ...rest, tags } : rest);
    },
    [edit, test]
  );

  // Words as the person types them: a number of seconds, none below 0 — what is not a number yet is left as it was.
  const handleDelay = useCallback(
    (text: string) => {
      const seconds = Number.parseFloat(text.replace(',', '.'));
      if (Number.isFinite(seconds)) {
        setStepDelay(seconds);
      }
    },
    [setStepDelay]
  );

  return (
    <Disclosure
      dense
      label="Settings"
      className="border-ui-line shrink-0 border-b"
      defaultOpen={needsLook}
      summary={`${test.page} · ${deviceNameOf(test.width)} · ${test.as ? `as ${test.as}` : 'as a guest'}`}
    >
      <Row label="Starts on">
        <Select size="xs" name="page" aria-label="Starts on" value={test.page} disabled={locked} onChange={handlePage}>
          {[...new Set([test.page, ...pages])].map(page => (
            <option key={page} value={page}>
              {page}
            </option>
          ))}
        </Select>
      </Row>
      <Row label="Device">
        <ToolGroup label="Device">
          {DEVICES.map(device => (
            <ToolButton
              key={device.width}
              icon={device.icon}
              title={`${device.name} · ${String(device.width)} px`}
              disabled={locked}
              active={(test.width ?? 1440) === device.width}
              onClick={handleWidth(device.width)}
            />
          ))}
        </ToolGroup>
      </Row>
      <Row label="Plays as">
        <Select
          size="xs"
          name="as"
          aria-label="Plays as"
          title="Who plays it: a guest or one of the space’s test accounts"
          value={test.as ?? ''}
          disabled={locked}
          onChange={handleAs}
        >
          <option value="">A guest</option>
          {(tests.accounts ?? []).map(account => (
            <option key={account.id} value={account.id}>
              {account.id}
            </option>
          ))}
        </Select>
      </Row>
      <Row label="Page state">
        <StartState state={test.given?.state} locked={locked} onChange={handleGiven} />
      </Row>
      <Row label="Tags">
        <JourneyTags tags={test.tags} known={knownTags} locked={locked} onChange={handleTags} />
      </Row>
      <Row label="Step pause (s)">
        <span className="w-20" title="How long to wait between steps, so that you can follow them on the page.">
          <Input
            size="xs"
            type="number"
            name="stepDelay"
            aria-label="Pause between steps, in seconds"
            min={0}
            step={0.05}
            value={String(stepDelay)}
            onChange={handleDelay}
          />
        </span>
      </Row>
    </Disclosure>
  );
};

export default TestSettings;
