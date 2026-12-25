import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import useSettingsAttention from './useSettingsAttention';

import type { Schema } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));

const attentionOf = (settings: Partial<Schema['settings']>, accounts = { enabled: false, mailCredential: null }) => {
  vi.mocked(useBuilderStore).mockReturnValue([[{ customCss: '', ...settings }, {}, [], []]] as unknown as ReturnType<
    typeof useBuilderStore
  >);
  vi.mocked(useGraphQL).mockReturnValue({ data: { accounts } } as unknown as ReturnType<typeof useGraphQL>);

  return renderHook(() => useSettingsAttention()).result.current;
};

// A setting that warned was found only by opening its page: the menu beside it said nothing.
describe('useSettingsAttention', () => {
  it('marks a site with no name or language, and nothing once it has both', () => {
    expect(attentionOf({}).site?.count).toBe(2);
    expect(attentionOf({ siteName: 'Acme', language: 'en' }).site?.count).toBe(0);
  });

  it('marks its own accounts that send no email, and dev tools left on for visitors', () => {
    expect(attentionOf({}, { enabled: true, mailCredential: null })['sign-in']?.count).toBe(1);
    expect(attentionOf({ debugMode: true }).security?.count).toBe(1);
    expect(attentionOf({ debugMode: true }).advanced?.count).toBe(0);
  });

  it('marks the redirects that go nowhere', () => {
    expect(attentionOf({ redirects: [{ from: '/old', to: 'gone' }] }).redirects).toEqual({
      count: 1,
      tone: 'caution',
      label: '1 redirect needs a look'
    });
    expect(attentionOf({ redirects: [{ from: '/old', to: 'https://example.com' }] }).redirects?.count).toBe(0);
  });
});
