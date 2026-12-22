import clsx from 'clsx';

import { MUTED } from '../../helpers';
import ElementChip from '../ElementChip';
import IssueFix from '../IssueFix';
import Message from '../Message';

/** Past this, the rest of the elements are counted rather than listed. */
const SHOWN_ELEMENTS = 12;

export type PlainIssueProps = {
  code: string;
  /** What a visitor meets and what to do about it, for somebody who builds by hand. */
  text: string;
  /** The elements it was found in, each once. */
  elementIds: string[];
  /** Something said beside the elements: that it can be fixed automatically, what taking it saves. */
  note?: string;
  /** What the linter says of each, and what to write instead: for whoever writes the space as code. */
  messages: string[];
  fix: string | null;
  fixLabel?: string;
  onDismiss: () => void;
};

/** A code said in plain words: what is wrong, where, and the linter's own words folded for whoever writes code. */
const PlainIssue = ({ code, text, elementIds, note, messages, fix, fixLabel, onDismiss }: PlainIssueProps) => {
  const hidden = elementIds.length - SHOWN_ELEMENTS;

  return (
    <div className="flex flex-col gap-2 py-1">
      <p className="text-ui-fg text-xs leading-relaxed">{text}</p>
      {(elementIds.length > 0 || note) && (
        <div className="flex flex-wrap items-center gap-1">
          {elementIds.slice(0, SHOWN_ELEMENTS).map(elementId => (
            <ElementChip key={elementId} elementId={elementId} onDismiss={onDismiss} />
          ))}
          {hidden > 0 && <span className={clsx('text-[11px]', MUTED)}>{`and ${String(hidden)} more`}</span>}
          {note && <span className={clsx('ml-auto text-[11px]', MUTED)}>{note}</span>}
        </div>
      )}
      <details className="group/code">
        <summary
          className={clsx(
            'hover:text-ui-fg flex w-fit cursor-pointer list-none items-center gap-1.5 rounded text-[11px] font-medium [&::-webkit-details-marker]:hidden',
            MUTED
          )}
        >
          <i
            className="fa-solid fa-chevron-right text-[9px] transition-transform group-open/code:rotate-90"
            aria-hidden
          />
          For developers
        </summary>
        <div className="border-ui-line mt-1.5 flex flex-col gap-2 border-l-2 pl-3">
          {messages.map((message, index) => (
            <Message key={index} text={message} />
          ))}
          {fix && <IssueFix fix={fix} label={fixLabel} />}
          <code className={clsx('font-mono text-[11px]', MUTED)}>{code}</code>
        </div>
      </details>
    </div>
  );
};

export default PlainIssue;
