import { use, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import UrlParams from '@pmodules/Variables/components/UrlParams';

import BranchesPane from './panes/BranchesPane';
import DatePane from './panes/DatePane';
import FlagsPane from './panes/FlagsPane';
import VariantsPane from './panes/VariantsPane';
import VisitorPane from './panes/VisitorPane';
import useCanvasVisitor from '../../hooks/useCanvasVisitor';

import type { ReactNode } from 'react';

type Pane = 'visitor' | 'variants' | 'flags' | 'date' | 'address' | 'branches';

/** A tab's mark: how many of its choices differ from the page left to itself. */
const countMark = (count: number): ReactNode =>
  count > 0 ? (
    <span className="bg-primary-500 rounded-full px-1 text-[9px] leading-tight text-white">{count}</span>
  ) : undefined;

/**
 * Everything the canvas's preview is tried with, in one place: who the visitor is, the variant of each Variants
 * element, the feature flags, the date and the address's parameters — each tab marked with how many of its choices are set — the
 * branch the page is compared with, and a reload, as a browser's F5. Docked beside the canvas where there is room, under the address bar's button else.
 */
const PreviewPanel = () => {
  const { reloadPage, newVisitor, comparing: comparedBranch, comparingVersion, reloadComparison } = use(AppContext);
  // What the canvas sets against the draft: a branch, or a snapshot under review.
  const comparing = comparedBranch ?? comparingVersion?.version.title;
  const [pane, setPane] = useState<Pane>(comparing ? 'branches' : 'visitor');
  // What is compared from elsewhere (a branch's card, a review) shows where it is looked at: the Compare tab.
  const [seen, setSeen] = useState(comparing);
  if (comparing !== seen) {
    setSeen(comparing);
    if (comparing) {
      setPane('branches');
    }
  }
  const { visitor } = useCanvasVisitor();
  const [[simulation, experimentsPicked, flagsForced, simulatedAt, queryParams]] = useBuilderStore([
    'visitorSimulation',
    'previewPicked',
    'flags.overrides.qa',
    'simulatedAt',
    'navigation.queryParams'
  ]);
  const visitorSet = (visitor.kind === 'editor' ? 0 : 1) + Object.keys(simulation ?? {}).length;

  return (
    <div className="flex min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-ui-fg grow text-xs font-semibold">Try the preview as</span>
        <button
          type="button"
          title={
            comparing
              ? 'Reload both — the draft and what it is compared with drawn again together, where they are: what plays as a page arrives plays on both'
              : "Reload — as a browser's F5: what the page set for this visit is emptied; what it keeps and the variants drawn stay"
          }
          className="text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]"
          onClick={comparing ? reloadComparison : reloadPage}
        >
          <i className="fa-solid fa-rotate-right" />
          Reload
        </button>
        <button
          type="button"
          title={
            comparing
              ? 'New visitor — both drawn again as a first visit, together: compared, each is one already'
              : 'New visitor — a first visit: nothing kept, and every test not picked by hand drawn again by its shares'
          }
          className="text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px]"
          onClick={comparing ? reloadComparison : newVisitor}
        >
          <i className="fa-solid fa-user-plus" />
          New visitor
        </button>
      </div>
      {/* Too narrow for six labels (a laptop's panel), the tabs not chosen show their icon alone (ViewTabs). */}
      <div className="-mx-1 px-1">
        <ViewTabs
          size="xs"
          dense
          tabs={[
            { id: 'visitor', label: 'Visitor', icon: 'fa-solid fa-user', mark: countMark(visitorSet) },
            {
              id: 'variants',
              label: 'Variants',
              icon: 'fa-solid fa-flask',
              mark: countMark((experimentsPicked ?? []).length)
            },
            {
              id: 'flags',
              label: 'Flags',
              icon: 'fa-solid fa-flag',
              mark: countMark(Object.keys(flagsForced ?? {}).length)
            },
            {
              id: 'date',
              label: 'Date',
              icon: 'fa-regular fa-calendar',
              mark: countMark(simulatedAt === undefined ? 0 : 1)
            },
            { id: 'address', label: 'URL', icon: 'fa-solid fa-link', mark: countMark(Object.keys(queryParams).length) },
            { id: 'branches', label: 'Compare', icon: 'fa-solid fa-code-compare', mark: countMark(comparing ? 1 : 0) }
          ]}
          selected={pane}
          onSelect={setPane}
        />
      </div>
      <div className="min-h-0 overflow-y-auto pr-0.5">
        {pane === 'visitor' && <VisitorPane />}
        {pane === 'variants' && <VariantsPane />}
        {pane === 'flags' && <FlagsPane />}
        {pane === 'date' && <DatePane />}
        {pane === 'address' && <UrlParams />}
        {pane === 'branches' && <BranchesPane />}
      </div>
    </div>
  );
};

export default PreviewPanel;
