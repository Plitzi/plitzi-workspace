import { describe, expect, it } from 'vitest';

import { embeddingOf } from './embedding';

import type { SSRSpaceDeployment } from '@plitzi/sdk-kernel/types';

const asked = (dest?: string) => ({ headers: dest ? { 'sec-fetch-dest': dest } : {} });

const ORIGIN = 'https://booking.example';

describe('a page drawn for a frame', () => {
  const salon: SSRSpaceDeployment = {
    spaceId: 1,
    tenant: {
      id: '2',
      slug: 'lola',
      name: 'Lola',
      version: 'v1',
      brand: {},
      addressedBy: 'path',
      frameAncestors: ['https://lolanails.example']
    }
  };

  it('names the sites that may frame it — its own origin for self — when an iframe asked for it', () => {
    expect(embeddingOf(asked('iframe'), undefined, salon, ORIGIN)).toEqual({
      origins: [ORIGIN, 'https://lolanails.example']
    });
    expect(embeddingOf(asked('iframe'), { frameOptions: ['https://partner.example'] }, { spaceId: 1 }, ORIGIN)).toEqual(
      {
        origins: ['https://partner.example']
      }
    );
  });

  it('is no embed for a page a tab asked for: a web page is a web page', () => {
    expect(embeddingOf(asked('document'), undefined, salon, ORIGIN)).toBeUndefined();
    expect(embeddingOf(asked(), undefined, salon, ORIGIN)).toBeUndefined();
  });

  it('is none where no site may frame it, and any where every site may', () => {
    expect(embeddingOf(asked('iframe'), undefined, { spaceId: 1 }, ORIGIN)).toBeUndefined();
    expect(embeddingOf(asked('iframe'), { frameOptions: false }, { spaceId: 1 }, ORIGIN)).toEqual({ origins: ['*'] });
    expect(embeddingOf(asked('iframe'), { frameOptions: 'SAMEORIGIN' }, { spaceId: 1 }, ORIGIN)).toEqual({
      origins: [ORIGIN]
    });
  });
});
