import type { NetworkInterfaceInfo } from 'node:os';

/**
 * This machine as another device on its network reaches it — a phone on the same Wi-Fi opening the project's server —
 * said once for the server, which prints where to open it, and the CLI, which makes a certificate naming it.
 */

/**
 * The interfaces a machine makes for its own virtual machines and containers, by name: macOS's `bridge100` and
 * `vmenet0`, Docker's, libvirt's, VMware's and VirtualBox's, Hyper-V's and WSL's. A phone on the Wi-Fi never reaches one.
 */
const VIRTUAL =
  /^(?:bridge\d{3,}|vmenet\d|vmnet\d|vboxnet\d|docker\d|br-[\da-f]{12}$|veth|virbr\d|podman\d|cni\d|vEthernet \(|VMware |VirtualBox )/;

/**
 * Its IPv4 addresses on the network (`os.networkInterfaces()`): what a phone opens it by today. Those only its own
 * virtual machines reach are left out, unless it has no other or `virtual` asks for them — a certificate names them all.
 */
export const networkAddresses = (
  interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>,
  { virtual = false }: { virtual?: boolean } = {}
): string[] => {
  const found = Object.entries(interfaces).flatMap(([name, entries]) =>
    (entries ?? [])
      .filter(entry => entry.family === 'IPv4' && !entry.internal)
      .map(({ address }) => ({ name, address }))
  );
  const reachable = found.filter(({ name }) => !VIRTUAL.test(name));

  return (virtual || reachable.length === 0 ? found : reachable).map(({ address }) => address);
};

/**
 * The name mDNS gives it (`os.hostname()` → `studio.local`), which outlives the address the router hands it: a
 * certificate made for it still serves after the address changes.
 */
export const localNetworkName = (machine: string): string => `${(machine.split('.').at(0) ?? '').toLowerCase()}.local`;
