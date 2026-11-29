import Server from '@pmodules/Server';

/** Everything of the space that runs on a server, in place of the canvas: an entry of the sidebar, as Settings is. */
const ContainerServer = () => (
  <div className="bg-ui-panel flex min-h-0 grow basis-0 flex-col">
    <Server />
  </div>
);

export default ContainerServer;
