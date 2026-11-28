import { describe, expect, it } from 'vitest';

import { readTenantBase, underTenantBase, withoutTenantBase } from './pagePath';

const pageWith = (content?: string): Pick<Document, 'querySelector'> => ({
  querySelector: () => (content === undefined ? null : ({ getAttribute: () => content } as unknown as Element))
});

describe("what a tenant's page asks its host for", () => {
  it('goes under the path the tenant was named by', () => {
    expect(underTenantBase('/fn/orders', '/acme')).toBe('/acme/fn/orders');
    expect(underTenantBase('/data/hours.json?x=1', '/acme')).toBe('/acme/data/hours.json?x=1');
  });

  it('is asked as it is when it leaves the host, is relative, or is already under the path', () => {
    expect(underTenantBase('https://api.example.com/x', '/acme')).toBe('https://api.example.com/x');
    expect(underTenantBase('//cdn.example.com/x', '/acme')).toBe('//cdn.example.com/x');
    expect(underTenantBase('fn/orders', '/acme')).toBe('fn/orders');
    expect(underTenantBase('/acme/fn/orders', '/acme')).toBe('/acme/fn/orders');
    expect(underTenantBase('/fn/orders', undefined)).toBe('/fn/orders');
  });

  it('reads the path off the page, and only one shaped as a tenant’s', () => {
    expect(readTenantBase(pageWith('/acme'))).toBe('/acme');
    expect(readTenantBase(pageWith('/evil.example'))).toBeUndefined();
    expect(readTenantBase(pageWith('//evil.example'))).toBeUndefined();
    expect(readTenantBase(pageWith())).toBeUndefined();
  });
});

describe('withoutTenantBase', () => {
  it('reads the address as the routes do: the page without the tenant it was drawn for', () => {
    expect(withoutTenantBase('/acme/book', '/acme')).toBe('/book');
    expect(withoutTenantBase('/acme', '/acme')).toBe('/');
    expect(withoutTenantBase('/acme?x=1', '/acme')).toBe('/?x=1');
    expect(withoutTenantBase('/acmeish/book', '/acme')).toBe('/acmeish/book');
    expect(withoutTenantBase('/book', undefined)).toBe('/book');
  });
});
