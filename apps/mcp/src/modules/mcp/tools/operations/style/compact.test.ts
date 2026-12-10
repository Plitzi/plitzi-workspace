import { describe, expect, it } from 'vitest';

import { expandCompact } from './compact';

describe('expandCompact', () => {
  it('lays compact under tablet and mobile, each rule of their own winning', () => {
    expect(
      expandCompact({
        desktop: { display: 'grid' },
        compact: { 'grid-template-columns': '1fr', gap: '12px' },
        mobile: { gap: '8px' }
      })
    ).toEqual({
      desktop: { display: 'grid' },
      tablet: { 'grid-template-columns': '1fr', gap: '12px' },
      mobile: { 'grid-template-columns': '1fr', gap: '8px' }
    });
  });

  it('expands it in every part inside: states, variants, pseudo-elements, ancestors, conditions, slots', () => {
    const narrow = { compact: { color: 'red' } };
    const both = { tablet: { color: 'red' }, mobile: { color: 'red' } };

    expect(
      expandCompact({
        states: { hover: narrow },
        variants: { primary: { ...narrow, pseudos: { after: narrow } } },
        ancestors: { card: { ...narrow, states: { hover: narrow } } },
        conditions: { 'motion-reduce': narrow },
        slots: { icon: { ...narrow, states: { hover: narrow } } }
      })
    ).toEqual({
      states: { hover: both },
      variants: { primary: { ...both, pseudos: { after: both } } },
      ancestors: { card: { ...both, states: { hover: both } } },
      conditions: { 'motion-reduce': both },
      slots: { icon: { ...both, states: { hover: both } } }
    });
  });

  // A name is a name: only a part's own `compact` key is the breakpoint.
  it('keeps a variant called compact as the variant it is', () => {
    expect(expandCompact({ variants: { compact: { desktop: { padding: '4px' } } } })).toEqual({
      variants: { compact: { desktop: { padding: '4px' } } }
    });
  });

  // In a patch, null removes the property: removed from both, unless one of them sets it again.
  it('carries a patch’s removals to both', () => {
    expect(expandCompact({ compact: { gap: null }, tablet: { gap: '4px' } })).toEqual({
      tablet: { gap: '4px' },
      mobile: { gap: null }
    });
  });
});
