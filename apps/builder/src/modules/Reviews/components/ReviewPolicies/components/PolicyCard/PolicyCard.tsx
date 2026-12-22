import Button from '@plitzi/plitzi-ui/Button';
import Switch from '@plitzi/plitzi-ui/Switch';
import clsx from 'clsx';
import { useCallback, useState } from 'react';

import { REVIEW_APPROVALS } from '@plitzi/sdk-shared/reviews';
import { ENVIRONMENT_META } from '@pmodules/App/helpers/environments';

import { policyWords } from '../../../../helpers';

import type { ReviewApprovals, ReviewPolicy } from '@plitzi/sdk-shared/reviews';
import type { PublishedEnvironment } from '@pmodules/App/helpers/environments';
import type { ChangeEvent, MouseEvent } from 'react';

export type PolicyCardProps = {
  environment: PublishedEnvironment;
  policy: ReviewPolicy;
  /** Who manages the space, on a plan that enforces it: the card offers to change it. */
  editable: boolean;
  /** The last environment of the way a version goes: no line leads on from its dot. */
  last: boolean;
  onChange: (environment: PublishedEnvironment, approvals: ReviewApprovals, client: boolean) => void;
};

const APPROVALS_SAID: Readonly<Record<ReviewApprovals, string>> = { 0: 'None', 1: '1 person', 2: '2 people' };

/**
 * One environment on the way a version goes live: its name, what publishing to it takes in a sentence and as marks —
 * the team's approvals, the client's — and, opened, the two things to set: how many of the team, and the client too.
 */
const PolicyCard = ({ environment, policy, editable, last, onChange }: PolicyCardProps) => {
  const [editing, setEditing] = useState(false);
  const meta = ENVIRONMENT_META[environment];
  const free = policy.approvals === 0 && !policy.client;

  const handleToggle = useCallback(() => setEditing(open => !open), []);

  const handleApprovals = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const approvals = REVIEW_APPROVALS.find(count => String(count) === event.currentTarget.value);
      if (approvals !== undefined && approvals !== policy.approvals) {
        onChange(environment, approvals, policy.client);
      }
    },
    [environment, onChange, policy.approvals, policy.client]
  );

  const handleClient = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onChange(environment, policy.approvals, event.target.checked),
    [environment, onChange, policy.approvals]
  );

  return (
    <li className="flex gap-3">
      <span className="flex w-3 shrink-0 flex-col items-center pt-3.5" aria-hidden>
        <span className={clsx('ring-ui-panel size-2.5 shrink-0 rounded-full ring-4', meta.dot)} />
        {!last && <span className="bg-ui-line-strong -mb-2 w-px grow" />}
      </span>
      <div
        className={clsx('border-ui-line bg-ui-panel mb-2 flex min-w-0 grow flex-col gap-2 rounded-lg border p-2.5', {
          'border-ui-line-strong': editing
        })}
      >
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 grow flex-col gap-0.5">
            <span className="text-ui-fg flex items-center gap-1.5 text-xs font-semibold">
              <i className={clsx(meta.icon, 'text-ui-fg-subtle text-[10px]')} aria-hidden />
              {meta.label}
            </span>
            <span className={clsx('text-[11px]', free ? 'text-ui-fg-subtle' : 'text-ui-fg-muted')}>
              {policyWords(policy)}
            </span>
          </div>
          {editable && (
            <Button size="xs" intent="secondary" aria-expanded={editing} onClick={handleToggle}>
              {editing ? 'Done' : 'Change'}
            </Button>
          )}
        </div>
        {!free && !editing && (
          <span className="flex flex-wrap gap-1">
            {policy.approvals > 0 && (
              <span className="bg-ui-raised text-ui-fg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium">
                <i className="fa-solid fa-user-check" aria-hidden />
                Team · {policy.approvals}
              </span>
            )}
            {policy.client && (
              <span className="bg-ui-raised text-ui-fg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium">
                <i className="fa-solid fa-handshake" aria-hidden />
                Client
              </span>
            )}
          </span>
        )}
        {editing && (
          <div className="border-ui-line flex flex-col gap-2.5 border-t pt-2.5">
            <div className="flex flex-col gap-1">
              <span className="text-ui-fg-muted text-[11px]" id={`team-approvals-${environment}`}>
                Approvals from the team
              </span>
              <div
                role="radiogroup"
                aria-labelledby={`team-approvals-${environment}`}
                className="bg-ui-raised grid grid-cols-3 gap-1 rounded-md p-0.5"
              >
                {REVIEW_APPROVALS.map(count => (
                  <button
                    key={count}
                    type="button"
                    role="radio"
                    aria-checked={policy.approvals === count}
                    value={String(count)}
                    className={clsx(
                      'focus-visible:ring-primary-500 cursor-pointer rounded px-2 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2',
                      {
                        'bg-ui-panel text-ui-fg shadow-sm': policy.approvals === count,
                        'text-ui-fg-subtle hover:text-ui-fg': policy.approvals !== count
                      }
                    )}
                    onClick={handleApprovals}
                  >
                    {APPROVALS_SAID[count]}
                  </button>
                ))}
              </div>
            </div>
            <label htmlFor={`client-approval-${environment}`} className="flex cursor-pointer items-center gap-2">
              <span className="flex min-w-0 grow flex-col">
                <span className="text-ui-fg text-[11px] font-medium">The client must also approve</span>
                <span className="text-ui-fg-subtle text-[11px]">From a review link, without an account.</span>
              </span>
              <Switch
                id={`client-approval-${environment}`}
                name={`client-approval-${environment}`}
                size="sm"
                checked={policy.client}
                onChange={handleClient}
              />
            </label>
          </div>
        )}
      </div>
    </li>
  );
};

export default PolicyCard;
