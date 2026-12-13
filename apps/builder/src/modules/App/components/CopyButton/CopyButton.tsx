import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';

import { copyText, NOT_COPIED_REASON } from '@plitzi/sdk-shared/helpers';

import { AFTER_COPY, SAID_FOR_MS } from './helpers';

import type { CopyOutcome } from './helpers';

export type CopyButtonProps = {
  /** What it copies — none yet (a link still being made), and the button waits. */
  value: string | undefined;
  /** What the button says it copies: "Copy link" unless another word fits better ("Copy URL"). */
  label?: string;
  /** Said to a reader and in its title: what is copied, where the row does not say it ("Copy the link for Ana"). */
  title?: string;
  className?: string;
};

/**
 * The builder's one copy button: a link, a URL, a line — the same icon and words everywhere, "Copied" on it once it
 * reached the clipboard, and "Not copied" with the reason in its title where the browser refused (the text stays on
 * the page to copy by hand).
 */
const CopyButton = ({ value, label = 'Copy link', title, className }: CopyButtonProps) => {
  const [outcome, setOutcome] = useState<CopyOutcome>('idle');

  useEffect(() => {
    if (outcome === 'idle') {
      return undefined;
    }

    const timer = setTimeout(() => setOutcome('idle'), SAID_FOR_MS);

    return () => clearTimeout(timer);
  }, [outcome]);

  const handleCopy = useCallback(() => {
    if (value === undefined || value === '') {
      return;
    }

    void copyText(value).then(copied => setOutcome(copied ? 'copied' : 'failed'));
  }, [value]);

  return (
    <Button
      size="xs"
      intent="secondary"
      iconPlacement="before"
      className={clsx('shrink-0 whitespace-nowrap', className)}
      title={outcome === 'failed' ? NOT_COPIED_REASON : title}
      aria-label={title}
      disabled={value === undefined || value === ''}
      onClick={handleCopy}
    >
      <Button.Icon icon={outcome === 'idle' ? 'fa-regular fa-copy' : AFTER_COPY[outcome].icon} />
      {outcome === 'idle' ? label : AFTER_COPY[outcome].words}
    </Button>
  );
};

export default CopyButton;
