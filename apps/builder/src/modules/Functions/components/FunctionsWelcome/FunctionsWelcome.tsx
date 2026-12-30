import Button from '@plitzi/plitzi-ui/Button';

import { FUNCTION_ROUTES_PREFIX } from '@plitzi/sdk-shared/actions';
import EmptyState from '@pmodules/App/components/EmptyState';
import ViewPage from '@pmodules/App/components/ViewPage';
import WelcomePoints from '@pmodules/App/components/WelcomePoints';

export type FunctionsWelcomeProps = { onStart: () => void };

const POINTS = [
  {
    icon: 'fa-bolt',
    title: 'Tasks',
    text: 'Steps that any action can run: read a feed, call an API or calculate something.'
  },
  {
    icon: 'fa-route',
    title: 'Routes',
    text: `The space’s own HTTP endpoints, under ${FUNCTION_ROUTES_PREFIX}.`
  },
  {
    icon: 'fa-shield-halved',
    title: 'Sandboxed',
    text: 'Plitzi runs them with the CPU each task needs. They can only reach the hosts you allow.'
  }
];

/** A space with no functions yet: what they are for, and one written already to change rather than a blank file. */
const FunctionsWelcome = ({ onStart }: FunctionsWelcomeProps) => (
  <ViewPage title="Functions">
    <EmptyState
      icon="fa-solid fa-code"
      title="The space’s own server code"
      description="When no step does what your flow needs, write your own in TypeScript. It is checked as you type and runs in a sandbox."
      action={
        <Button size="sm" onClick={onStart}>
          Start with an example
        </Button>
      }
    />
    <WelcomePoints points={POINTS} />
    <span className="text-ui-fg-subtle text-xs">
      Or work in your own editor: <code>plitzi space pull functions</code> edits these same files.
    </span>
  </ViewPage>
);

export default FunctionsWelcome;
