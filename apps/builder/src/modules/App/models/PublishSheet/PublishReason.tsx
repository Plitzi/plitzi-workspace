import { useCallback } from 'react';

import { CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';

import type { ChangeEvent } from 'react';

export type PublishReasonProps = {
  value: string;
  onChange: (reason: string) => void;
};

/**
 * Why it goes out, in the person's words: kept with the release — and with the version saved on the way — and shown
 * beside it in the Activity, as an agent's reason is. What changed is the version's description; this is the why.
 */
const PublishReason = ({ value, onChange }: PublishReasonProps) => {
  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value), [onChange]);

  return (
    <label className="flex flex-col gap-1">
      <span className="text-ui-fg text-xs font-medium">Why? (optional)</span>
      <input
        type="text"
        maxLength={CHANGE_REASON_MAX}
        value={value}
        placeholder="The client approved it, a fix for the contact form…"
        className="border-ui-line bg-ui-panel text-ui-fg focus:border-primary-500 rounded-md border px-2 py-1.5 text-sm outline-none"
        onChange={handleChange}
      />
      <span className="text-ui-fg-subtle text-[11px]">Shown with this release in the Activity.</span>
    </label>
  );
};

export default PublishReason;
