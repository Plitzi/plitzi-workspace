import Button from '@plitzi/plitzi-ui/Button';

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
  <div className="flex grow items-center justify-center overflow-auto p-6">
    <div className="flex max-w-xl flex-col items-center gap-6 text-center">
      <span className="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-300 flex size-12 items-center justify-center rounded-xl">
        <i className="fa-solid fa-database" />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="text-ui-fg text-lg font-semibold">The space’s own data</h3>
        <p className="text-ui-fg-muted text-sm">
          A catalogue, a price list or a menu: JSON that your pages read, stored in the space instead of in a separate
          service.
        </p>
      </div>
      <div className="grid w-full grid-cols-1 gap-2 text-left sm:grid-cols-3">
        {POINTS.map(point => (
          <div key={point.title} className="border-ui-line bg-ui-panel flex flex-col gap-1.5 rounded-lg border p-3">
            <i className={`fa-solid ${point.icon} text-ui-fg-subtle text-xs`} />
            <span className="text-ui-fg text-xs font-semibold">{point.title}</span>
            <span className="text-ui-fg-muted text-xs leading-relaxed">{point.text}</span>
          </div>
        ))}
      </div>
      <Button onClick={onStart}>Start with an example</Button>
      <span className="text-ui-fg-subtle text-[11px]">
        Or work in your own editor: a project&apos;s <code>src/data/</code> is uploaded with{' '}
        <code>plitzi space push</code>.
      </span>
    </div>
  </div>
);

export default DataWelcome;
