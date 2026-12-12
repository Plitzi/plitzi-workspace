import ViewNav from '@pmodules/App/components/ViewNav';

import ClientGuide from './components/ClientGuide';
import Decisions from './components/Decisions';
import Deliveries from './components/Deliveries';
import DesignSystemDoc from './components/DesignSystemDoc';
import HandoverSummary from './components/HandoverSummary';

import type { ViewNavGroup } from '@pmodules/App/components/ViewNav';

const GROUPS: ViewNavGroup[] = [
  {
    label: 'To the client',
    sections: [
      { id: 'deliveries', label: 'Deliveries', icon: 'fa-solid fa-box', content: <Deliveries /> },
      { id: 'guide', label: 'Editing guide', icon: 'fa-solid fa-book-open', content: <ClientGuide /> }
    ]
  },
  {
    label: 'To the team',
    sections: [
      { id: 'design-system', label: 'Design system', icon: 'fa-solid fa-swatchbook', content: <DesignSystemDoc /> },
      { id: 'decisions', label: 'Decisions', icon: 'fa-solid fa-scale-balanced', content: <Decisions /> },
      { id: 'summary', label: 'Handing over', icon: 'fa-solid fa-people-arrows', content: <HandoverSummary /> }
    ]
  }
];

/**
 * A project changing hands, in one view: the versions delivered with their notes, a guide for whoever edits the site
 * after, the design system written down, the decisions kept and why, and what the next person on the project needs.
 * Moving the space to the client's workspace is in the space's settings, as it always was.
 */
const Handover = () => <ViewNav name="handover" title="Handover" groups={GROUPS} />;

export default Handover;
