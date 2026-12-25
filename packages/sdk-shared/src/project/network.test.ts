import { describe, expect, it } from 'vitest';

import { localNetworkName, networkAddresses } from './network';

import type { NetworkInterfaceInfo } from 'node:os';

const v4 = (address: string, internal = false): NetworkInterfaceInfo => ({
  address,
  family: 'IPv4',
  internal,
  netmask: '',
  mac: '',
  cidr: null
});

const v6 = (address: string, internal = false): NetworkInterfaceInfo => ({
  address,
  family: 'IPv6',
  internal,
  netmask: '',
  mac: '',
  cidr: null,
  scopeid: 0
});

describe('this machine on its network', () => {
  it('is reached by its external IPv4 addresses, not its loopback or IPv6 ones', () => {
    expect(
      networkAddresses({
        lo0: [v4('127.0.0.1', true), v6('::1', true)],
        en0: [v6('fe80::1'), v4('192.168.1.20')],
        en7: [v4('10.0.0.5')]
      })
    ).toEqual(['192.168.1.20', '10.0.0.5']);
  });

  // A Mac running a virtual machine was told its certificate did not name an address no phone could ever open.
  it('is not reached by the addresses only its virtual machines and containers have', () => {
    const interfaces = {
      en0: [v4('192.168.1.20')],
      br0: [v4('192.168.1.21')],
      bridge100: [v4('192.168.64.1')],
      docker0: [v4('172.17.0.1')],
      'br-0123456789ab': [v4('172.18.0.1')],
      'vEthernet (WSL)': [v4('172.20.0.1')]
    };

    expect(networkAddresses(interfaces)).toEqual(['192.168.1.20', '192.168.1.21']);
    expect(networkAddresses(interfaces, { virtual: true })).toHaveLength(6);
    expect(networkAddresses({ docker0: [v4('172.17.0.1')] })).toEqual(['172.17.0.1']);
  });

  it('answers by its mDNS name, whatever the hostname says', () => {
    expect(localNetworkName('Studio-MacBook.local')).toBe('studio-macbook.local');
    expect(localNetworkName('studio')).toBe('studio.local');
  });
});
