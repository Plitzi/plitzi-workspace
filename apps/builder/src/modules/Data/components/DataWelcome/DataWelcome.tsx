import Button from '@plitzi/plitzi-ui/Button';

import EmptyState from '@pmodules/App/components/EmptyState';
import ViewPage from '@pmodules/App/components/ViewPage';

export type DataWelcomeProps = { onStart: () => void };

const POINTS = [
  {
    icon: 'fa-server',
    title: 'Read on the server',
    text: 'Use a provider with a server runtime and the query /data/products.json. The page arrives with the data already in it.'
  },
  {
    icon: 'fa-eye-slash',
    title: 'Never public',
    text: 'Nobody can request the file itself. A page includes whatever it reads, so keep private fields in an action.'
  },
  {
    icon: 'fa-clock-rotate-left',
    title: 'Published with the space',
    text: 'The live site reads the data from your last publish. The builder reads this draft.'
  }
];

/** A space with no data yet: what it is for, and a file written already to change rather than a blank one. */
const DataWelcome = ({ onStart }: DataWelcomeProps) => (
  <ViewPage title="Data">
    <EmptyState
      icon="fa-solid fa-database"
      title="The space’s own data"
      description="A catalogue, a price list or a menu: JSON that your pages read, stored in the space instead of in a separate service."
      action={
        <Button size="sm" onClick={onStart}>
          Start with an example
        </Button>
      }
    />
    <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
      {POINTS.map(point => (
        <div key={point.title} className="border-ui-line flex flex-col gap-1.5 rounded-lg border p-3">
          <i className={`fa-solid ${point.icon} text-ui-fg-subtle text-xs`} aria-hidden />
          <span className="text-ui-fg text-xs font-semibold">{point.title}</span>
          <span className="text-ui-fg-muted text-xs leading-relaxed">{point.text}</span>
        </div>
      ))}
    </div>
    <span className="text-ui-fg-subtle text-xs">
      Or work in your own editor: a project&apos;s <code>src/data/</code> is uploaded with{' '}
      <code>plitzi space push</code>.
    </span>
  </ViewPage>
);

export default DataWelcome;
