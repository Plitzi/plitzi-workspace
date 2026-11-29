import Settings from '@pmodules/Settings';

/** The space's settings, in place of the canvas: an entry of the sidebar, as Server is. */
const ContainerSettings = () => (
  <div className="bg-ui-panel flex min-h-0 grow basis-0 flex-col">
    <Settings />
  </div>
);

export default ContainerSettings;
