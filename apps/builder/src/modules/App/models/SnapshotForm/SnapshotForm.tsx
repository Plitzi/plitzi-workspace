import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm, useFormWatch } from '@plitzi/plitzi-ui/Form';
import { useCallback, useEffect, useRef } from 'react';
import { z } from 'zod';

import { CHANGE_REASON_MAX } from '@plitzi/sdk-shared/history';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';
import useSpaceIssues from '@pmodules/Space/hooks/useSpaceIssues';
import { TestsGate, useTestsGate } from '@pmodules/Tests';

import ChangesSummary, { useVersionChanges } from '../../components/ChangesSummary';
import EnvironmentSegments from '../../components/EnvironmentSegments';
import SnapshotPruneNotice from '../../components/SnapshotPruneNotice';
import VersionContents from '../../components/VersionContents';
import { ENVIRONMENT_META, PUBLISHED_ENVIRONMENTS, isPublished, revisionName } from '../../helpers/environments';
import useLatestSnapshots, { latestDetail } from '../../hooks/useLatestSnapshots';

import type { PublishedEnvironment } from '../../helpers/environments';
import type { MouseEvent } from 'react';

const snapshotFormSchema = z.object({
  environment: z.enum(['development', 'staging', 'production']),
  description: z.string().max(200, { message: 'At most 200 characters' }),
  reason: z.string().max(CHANGE_REASON_MAX, { message: `At most ${String(CHANGE_REASON_MAX)} characters` })
});

export type SnapshotFormValues = z.infer<typeof snapshotFormSchema> & {
  /** Pressed "Save and publish…": the publish sheet opens next, on this version. */
  thenPublish: boolean;
  /** Why it is saved with the space's tests not passing, where a domain shows it at once. */
  despiteTests?: string;
};

export type SnapshotFormProps = {
  environment?: PublishedEnvironment;
  onClose?: (e?: MouseEvent) => void;
  onSubmit?: (e: MouseEvent | undefined, values: SnapshotFormValues) => void;
};

/** Cancel beside the actions, as quiet as a link: the action is what the footer is for. */
const QUIET_BUTTON = 'border-transparent bg-transparent text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover';

/**
 * Make a snapshot: which environment it goes to, what it changes against that environment's latest, what it is for —
 * and only the notices that apply. One primary: snapshot and go on to publish it; snapshot alone stays beside it.
 */
const SnapshotForm = ({ environment, onClose, onSubmit }: SnapshotFormProps) => {
  // An environment the space's plan does not include is shown, and locked with the plan that does.
  const { locked } = useSpaceEntitlements();
  const { byEnvironment, newest, loading: readingLatest } = useLatestSnapshots();
  const { issues } = useSpaceIssues();
  const first = environment ?? PUBLISHED_ENVIRONMENTS.find(value => !locked(value)) ?? 'production';
  const form = useForm({
    defaultValues: { environment: first, description: '', reason: '' },
    config: { schema: snapshotFormSchema }
  });
  const chosen = useFormWatch(form.formMethods, 'environment');
  const { setValue } = form.formMethods;
  const usual = environment ?? newest?.environment;
  const picked = useRef(false);
  // Where the space's last version went is where the next one goes, unless the person says otherwise: a space whose only
  // version was live in Production was offered its first Development one.
  useEffect(() => {
    if (!readingLatest && usual && isPublished(usual) && !locked(usual) && !picked.current) {
      picked.current = true;
      setValue('environment', usual);
    }
  }, [readingLatest, usual, locked, setValue]);

  const latest = byEnvironment[chosen];
  const { changes, loading } = useVersionChanges(
    latest ? { environment: chosen, revision: latest.revision } : undefined,
    { environment: 'main' }
  );
  const thenPublish = useRef(false);
  const gate = useTestsGate({ draft: true, into: chosen });
  const { variables: despiteTests, followers } = gate;
  // Where a domain shows each new version as it is saved, saving one publishes it: only then do the tests hold it.
  const held = followers.length > 0;
  const warnings = issues?.warnings.length ?? 0;

  const handleSubmitInternal = useCallback(
    (values: z.infer<typeof snapshotFormSchema>) =>
      onSubmit?.(undefined, { ...values, ...(held ? despiteTests : {}), thenPublish: thenPublish.current }),
    [despiteTests, held, onSubmit]
  );

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      {/* The form's buttons are in the modal's body, which scrolls whole on a low window: only what is above them does. */}
      <Form.Body className="-mx-1 max-h-[calc(100dvh-12rem)] gap-4 overflow-y-auto px-1">
        <p className="text-ui-fg-subtle text-sm">
          Keep the current draft as a version you can publish, compare or go back to.
          {!held && ' Visitors will not see any change yet.'}
        </p>
        <Form.Custom
          name="environment"
          render={({ field: { value, onChange } }) => (
            <EnvironmentSegments
              label="Environment"
              value={value as PublishedEnvironment}
              onChange={next => {
                picked.current = true;
                onChange(next);
              }}
              segments={PUBLISHED_ENVIRONMENTS.map(env => ({
                value: env,
                detail: latestDetail(byEnvironment[env]),
                lockedBy: locked(env)?.requires
              }))}
            />
          )}
        />
        {latest ? (
          <ChangesSummary
            title={`What changes since ${revisionName(chosen, latest.revision)}`}
            changes={changes}
            loading={loading}
          />
        ) : (
          <VersionContents
            environment="main"
            title={`The first ${ENVIRONMENT_META[chosen].label} version will include`}
          />
        )}
        <Form.TextArea
          name="description"
          label="Description"
          placeholder="What is in it, for example: spring menu, new booking form"
          size="sm"
        />
        {/* What it holds is the description; why it is kept is the person's own words, shown in the Activity. */}
        <Form.Input
          name="reason"
          label="Why? (optional)"
          placeholder="The client approved it, a fix for the contact form…"
          size="sm"
        />
        <TestsGate
          standing={gate.standing}
          asking={gate.asking}
          hint={
            held
              ? `${followers.join(', ')} shows each new ${ENVIRONMENT_META[chosen].label} version at once, so they must pass first.`
              : 'The version is saved either way. They must pass before it is published.'
          }
          onPlayAgain={gate.playAgain}
          {...(held ? { holds: 'save', despite: gate.despite, onDespite: gate.onDespite } : {})}
        />
        <ul className="text-ui-fg-subtle flex flex-col gap-1 text-xs">
          {warnings > 0 && (
            <li className="flex items-center gap-1.5">
              <i className="fa-solid fa-triangle-exclamation w-3.5 text-center text-amber-500" />
              {warnings === 1 ? '1 thing' : `${String(warnings)} things`} to check in the space. You can still save the
              version.
            </li>
          )}
          <li>
            <details>
              <summary className="hover:text-ui-fg flex w-fit cursor-pointer items-center gap-1.5">
                <i className="fa-solid fa-flag w-3.5 text-center" />
                Feature flags belong to the environment, not to the version
              </summary>
              <p className="mt-1 pl-5">
                Saving it sends the draft’s flags to {ENVIRONMENT_META[chosen].label} and keeps a copy only as a
                fallback. If you go back to an older version later, the environment’s flags do not change.
              </p>
            </details>
          </li>
        </ul>
        <SnapshotPruneNotice environment={chosen} />
      </Form.Body>
      <Form.Footer justify="end" className="gap-2">
        <Button onClick={onClose} size="sm" intent="custom" className={QUIET_BUTTON}>
          Cancel
        </Button>
        {/* Not a submit: Enter does what the form was opened for, and publishing is asked for by its own button. */}
        <Button
          size="sm"
          intent="secondary"
          disabled={held && gate.blocked}
          onClick={(e: MouseEvent<HTMLButtonElement>) => {
            thenPublish.current = true;
            e.currentTarget.form?.requestSubmit();
          }}
        >
          Save and publish…
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={held && gate.blocked}
          onClick={() => {
            thenPublish.current = false;
          }}
        >
          Save version
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default SnapshotForm;
