import clsx from 'clsx';
import { useCallback } from 'react';

import { agoShort } from '@pmodules/Notifications/helpers';

import { detailsHeight, detailsOf, GRAPH } from '../../../../helpers';
import BranchPill from '../../../BranchPill';

import type { GraphRow, LaneTone } from '../../../../helpers';

export type GraphRowItemProps = {
  row: GraphRow;
  /** Where its words start: past the graph's lanes. */
  indent: number;
  /** When it comes in, after the rows above it. */
  delay?: string;
  selected: boolean;
  /** The colour of the branch it is a row of: none for the draft's. */
  tone?: LaneTone;
  /** The branch this builder is on. */
  here?: string;
  /** Opened to what it changed. */
  open: boolean;
  onSelect: (branch: string) => void;
  onToggle: (key: string) => void;
};

/**
 * One row of the graph, beside its node: what happened, by whom, how long ago — a branch's row selects the branch, and
 * one with something to say opens under its line to it: what that change changed, or each change it stands for.
 */
const GraphRowItem = ({ row, indent, delay, selected, tone, here, open, onSelect, onToggle }: GraphRowItemProps) => {
  const branch = 'branch' in row ? row.branch : undefined;
  const details = detailsOf(row);
  const opens = details.length > 0;

  const handleClick = useCallback(() => {
    if (branch) {
      onSelect(branch);
    }

    if (opens) {
      onToggle(row.key);
    }
  }, [branch, onSelect, onToggle, opens, row.key]);

  return (
    <li
      style={{ height: GRAPH.row + (open ? detailsHeight(details.length) : 0), animationDelay: delay }}
      className="motion-safe:animate-branch-row-in"
    >
      <button
        type="button"
        disabled={!branch}
        aria-pressed={branch ? selected : undefined}
        aria-expanded={opens ? open : undefined}
        style={{ paddingLeft: indent, height: GRAPH.row }}
        className={clsx('flex w-full min-w-0 items-center gap-2 pr-3 text-left transition-colors duration-200', {
          'hover:bg-ui-hover cursor-pointer': branch,
          'bg-ui-active': selected,
          'cursor-default': !branch
        })}
        onClick={handleClick}
      >
        <span className="flex min-w-0 grow items-center gap-1.5 overflow-hidden">
          {row.kind === 'now' && <span className="text-ui-fg font-medium">The draft, now</span>}
          {row.kind === 'draft' && <span className="text-ui-fg-muted shrink-[4] truncate">{row.summary}</span>}
          {row.kind === 'drafts' && (
            <span className="text-ui-fg-muted shrink-[4] truncate">
              <span className="text-ui-fg-subtle">{row.count} changes on the draft · latest:</span> {row.summary}
            </span>
          )}
          {row.kind === 'root' && <span className="text-ui-fg-subtle">The draft, before these branches</span>}
          {row.kind === 'gap' && (
            <span className="text-ui-fg-subtle shrink-[4] truncate italic">
              Earlier changes of the draft are in the Activity
            </span>
          )}
          {row.kind === 'start' && tone && (
            <>
              <BranchPill name={row.branch} tone={tone} />
              <span className="text-ui-fg-subtle shrink-[4] truncate">started from the draft</span>
            </>
          )}
          {row.kind === 'change' && tone && (
            <>
              {row.head && <BranchPill name={row.branch} tone={tone} />}
              {row.count === undefined && <span className="text-ui-fg shrink-[4] truncate">{row.summary}</span>}
              {row.count !== undefined && (
                <span className="text-ui-fg-muted flex shrink-[4] items-center gap-1 truncate">
                  <i className="fa-solid fa-layer-group text-[10px]" aria-hidden />
                  {row.summary}
                </span>
              )}
            </>
          )}
          {row.kind === 'empty' && tone && (
            <>
              <BranchPill name={row.branch} tone={tone} />
              <span className="text-ui-fg-subtle shrink-[4] truncate italic">no changes yet</span>
            </>
          )}
          {row.kind === 'merge' && tone && (
            <>
              <BranchPill name={row.branch} tone={tone} />
              <span className="text-ui-fg-muted shrink-[4] truncate">
                merged into the draft
                {row.count !== undefined && ` · ${row.count === 1 ? '1 change' : `${String(row.count)} changes`}`}
              </span>
            </>
          )}
          {branch && branch === here && (row.kind === 'empty' || (row.kind === 'change' && row.head)) && (
            <span className="text-primary-600 dark:text-primary-300 shrink-0 text-[10px] font-semibold">
              YOU ARE HERE
            </span>
          )}
        </span>
        {row.kind !== 'root' && row.kind !== 'now' && row.kind !== 'gap' && (
          <span className="text-ui-fg-subtle shrink-0 text-[10px] tabular-nums">
            {'by' in row ? `@${row.by} · ` : ''}
            {agoShort(row.at)}
          </span>
        )}
        {opens && (
          <i
            className={clsx(
              'fa-solid text-ui-fg-subtle shrink-0 text-[8px]',
              open ? 'fa-chevron-down' : 'fa-chevron-right'
            )}
            aria-hidden
          />
        )}
      </button>
      {open && (
        <ul
          aria-label={`What ${row.kind === 'merge' ? 'it brought' : 'it changed'}`}
          style={{ paddingLeft: indent, paddingBottom: GRAPH.detailPad }}
          className="text-ui-fg-muted flex flex-col pr-3 text-[11px]"
        >
          {details.map((line, index) => (
            <li
              key={`${String(index)}:${line}`}
              style={{ height: GRAPH.detail }}
              className="flex min-w-0 items-center gap-1.5"
              title={line}
            >
              <span className="bg-ui-fg-subtle h-1 w-1 shrink-0 rounded-full" aria-hidden />
              <span className="truncate">{line}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default GraphRowItem;
