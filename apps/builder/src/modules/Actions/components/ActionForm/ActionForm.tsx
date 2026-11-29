import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo, useState } from 'react';

import { actionName, validateActionDocument } from '@plitzi/sdk-shared/actions';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';

import Workflow from '../../../Interactions/components/Workflow';
import { issueWhere, TRIGGER_TITLES } from '../../helpers';
import ActionCheck from '../ActionCheck';
import ActionEvents from '../ActionEvents';
import ActionTestRun from '../ActionTestRun';
import ActionWebhookUrl from '../ActionWebhookUrl';

import type {
  ActionRunReport,
  ActionDocument,
  ActionField,
  ActionTaskDescriptor,
  ActionTriggerType,
  ElementInteraction,
  InteractionCallback,
  InteractionCallbackParam,
  SpaceAction,
  SpaceCredential
} from '@plitzi/sdk-shared';

export type ActionFormProps = {
  action?: SpaceAction;
  tasks: ActionTaskDescriptor[];
  credentials: SpaceCredential[];
  deployments: { environment: string; domain: string; isDefault: boolean }[];
  onRun: (
    identifier: string,
    input: Record<string, unknown>,
    trigger: ActionTriggerType
  ) => Promise<ActionRunReport | undefined>;
  onSubmit: (name: string, document: ActionDocument) => Promise<void> | void;
  onCancel: () => void;
};

const emptyDocument = (): ActionDocument => ({ name: '', nodes: {} });

const ACCESS_OPTIONS = [
  { label: 'Signed-in visitors', value: 'session' },
  { label: 'Visitors with permissions', value: 'role' },
  { label: 'Anyone, signed out included', value: 'public' }
];

type TriggerParams = Record<string, InteractionCallbackParam>;

const callerParams: TriggerParams = {
  access: { type: 'select', defaultValue: 'session', label: 'Who may', canBind: false, options: ACCESS_OPTIONS },
  permissions: {
    type: 'text',
    defaultValue: '',
    label: 'Permissions (comma separated)',
    canBind: false,
    when: params => params.access === 'role'
  },
  input: { type: 'codemirror-json', defaultValue: '{}', label: 'Input it accepts', canBind: false }
};

const signatureParams = (credentials: SpaceCredential[]): TriggerParams => ({
  signatureCredential: {
    type: 'select',
    defaultValue: '',
    label: credentials.length > 0 ? 'Signing secret' : 'Signing secret — add one in Credentials first',
    canBind: false,
    options: credentials.map(credential => ({
      label: `${credential.name} (${credential.identifier})`,
      value: credential.identifier
    }))
  },
  signatureHeader: {
    type: 'select',
    defaultValue: 'x-signature',
    label: 'Header the signature arrives in',
    canBind: false,
    options: [
      { label: 'x-signature (the default)', value: 'x-signature' },
      { label: 'x-hub-signature-256 — GitHub', value: 'x-hub-signature-256' },
      { label: 'x-shopify-hmac-sha256 — Shopify', value: 'x-shopify-hmac-sha256' }
    ],
    when: params => Boolean(params.signatureCredential)
  },
  signatureAlgorithm: {
    type: 'select',
    defaultValue: 'sha256',
    label: 'Algorithm',
    canBind: false,
    options: [
      { label: 'SHA-256 (almost always this)', value: 'sha256' },
      { label: 'SHA-1', value: 'sha1' }
    ],
    when: params => Boolean(params.signatureCredential)
  },
  signatureSecretField: {
    type: 'text',
    defaultValue: '',
    label: 'Which key of that credential holds the secret — blank means secret',
    canBind: false,
    when: params => Boolean(params.signatureCredential)
  },
  signatureTimestampHeader: {
    type: 'text',
    defaultValue: '',
    label: 'Only if the sender puts the signing time in its own header',
    canBind: false,
    when: params => Boolean(params.signatureCredential)
  },
  signatureToleranceSeconds: {
    type: 'text',
    defaultValue: '',
    label: 'Reject deliveries signed more than N seconds ago',
    canBind: false,
    when: params => Boolean(params.signatureCredential) && Boolean(params.signatureTimestampHeader)
  }
});

const triggerParamsFor = (credentials: SpaceCredential[]): Record<string, TriggerParams> => ({
  call: callerParams,
  render: {
    ...callerParams,
    cacheSeconds: {
      type: 'text',
      defaultValue: '',
      label: 'Reuse the answer for (seconds)',
      canBind: false
    }
  },
  webhook: { ...callerParams, ...signatureParams(credentials) },
  // Started by a run that was let in already — `flow.later`, `ctx.later` — so it states only what it is handed.
  later: { input: callerParams.input },
  schedule: {
    cron: { type: 'text', defaultValue: '0 * * * *', label: 'Cron', canBind: false },
    timezone: {
      type: 'text',
      defaultValue: '',
      label: 'Timezone — an IANA name like America/Santiago. Empty means UTC',
      canBind: false
    }
  }
});

const isCredentialParam = (param: unknown): param is { label?: string; credentialProvider: string } =>
  typeof param === 'object' &&
  param !== null &&
  'credentialProvider' in param &&
  typeof param.credentialProvider === 'string';

/**
 * A task param that names a credential, offered as this space's credentials of that kind.
 *
 * The task says which kind (`credentialProvider`); only the editor knows which ones the space holds. A text box would
 * ask somebody to type an identifier they have to go and look up, and to get it wrong silently.
 */
const offerCredentials = (params: Record<string, unknown>, credentials: SpaceCredential[]): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(params).map(([key, param]) => {
      if (!isCredentialParam(param)) {
        return [key, param];
      }

      const matching = credentials.filter(credential => credential.provider === param.credentialProvider);
      const label = param.label ?? 'Credential';

      return [
        key,
        {
          type: 'select',
          canBind: false,
          defaultValue: '',
          label: matching.length > 0 ? label : `${label} — add one in Credentials first`,
          options: [
            { label: 'Select a credential…', value: '' },
            ...matching.map(credential => ({
              label: `${credential.name} (${credential.identifier})`,
              value: credential.identifier
            }))
          ]
        }
      ];
    })
  );

/** Where the space's own functions are listed among the steps: apart from the platform's tasks. */
const SPACE_FUNCTIONS_GROUP = 'Functions';

/** …and the server halves of the plugins it uses, apart again: their steps came with a plugin. */
const PLUGIN_FUNCTIONS_GROUP = 'Plugins';

const GROUPS: Partial<Record<ActionTaskDescriptor['origin'], string>> = {
  space: SPACE_FUNCTIONS_GROUP,
  plugin: PLUGIN_FUNCTIONS_GROUP
};

const asNodeDefinitions = (tasks: ActionTaskDescriptor[], credentials: SpaceCredential[]): InteractionCallback[] => {
  const triggerParams = triggerParamsFor(credentials);

  return [
    ...Object.keys(TRIGGER_TITLES).map(kind => ({
      action: kind,
      title: TRIGGER_TITLES[kind],
      type: 'trigger' as const,
      params: triggerParams[kind],
      preview: {}
    })),
    ...tasks.map(task => ({
      action: task.name,
      title: task.title,
      type: 'task' as const,
      ...(GROUPS[task.origin] ? { group: GROUPS[task.origin] } : {}),
      params: offerCredentials(task.params, credentials) as InteractionCallback['params'],
      preview: {}
    }))
  ];
};

const deriveOutput = (nodes: Record<string, ElementInteraction>): Record<string, ActionField> => {
  const step = Object.values(nodes)
    .filter(node => node.action === 'flow.output')
    .at(-1);
  const raw = step?.params.values;
  if (typeof raw !== 'string') {
    return {};
  }

  try {
    // Tokens become literal numbers so JSON.parse yields the keys and each value's type.
    const parsed = JSON.parse(raw.replace(/\{\{[^}]*\}\}/g, '0')) as Record<string, unknown>;

    return Object.entries(parsed).reduce<Record<string, ActionField>>((acum, [key, value]) => {
      acum[key] = { type: typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'text' };

      return acum;
    }, {});
  } catch {
    return {};
  }
};

const ActionForm = ({ action, tasks, credentials, deployments, onRun, onSubmit, onCancel }: ActionFormProps) => {
  const [document, setDocument] = useState<ActionDocument>(() => action?.document ?? emptyDocument());
  const [isSaving, setIsSaving] = useState(false);

  const nodeDefinitions = useMemo(() => asNodeDefinitions(tasks, credentials), [tasks, credentials]);
  /** The trigger names the action — see `actionName`. There is no field for it, and nothing to keep in step. */
  const name = useMemo(() => actionName(document), [document]);
  const report = useMemo(() => validateActionDocument({ ...document, name }), [document, name]);
  const hasWebhook = useMemo(
    () => Object.values(document.nodes).some(node => node.type === 'trigger' && node.action === 'webhook'),
    [document]
  );

  const patch = useCallback(
    (changes: Partial<ActionDocument>) => setDocument(current => ({ ...current, ...changes })),
    []
  );

  const handleChangeNodes = useCallback(
    (nodes: Record<string, ElementInteraction>) => patch({ nodes, output: deriveOutput(nodes) }),
    [patch]
  );

  const handleRun = useCallback(
    (input: Record<string, unknown>, trigger: ActionTriggerType) => onRun(action?.identifier ?? '', input, trigger),
    [action, onRun]
  );

  const handleSubmit = useCallback(async () => {
    setIsSaving(true);
    try {
      await onSubmit(name, { ...document, name });
    } finally {
      setIsSaving(false);
    }
  }, [name, document, onSubmit]);

  // A flow not started yet is not wrong yet: "no way in" on a blank canvas only repeats what the canvas already says.
  const started = Object.keys(document.nodes).length > 0;

  const problems = started ? report.errors.length + report.warnings.length : 0;

  return (
    <ViewPage
      onBack={onCancel}
      backLabel="Actions"
      title={name || (action ? action.name : 'New action')}
      description="The trigger's own name is the action's — open it to rename both at once."
      actions={
        <>
          <Button size="sm" intent="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" disabled={isSaving || !report.valid || !name} onClick={handleSubmit}>
            {action ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <div className="@container">
        <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-6">
            {problems > 0 && (
              <ViewSection
                title={problems === 1 ? '1 thing to look at' : `${String(problems)} things to look at`}
                description={
                  report.errors.length > 0 ? 'It cannot be saved until the first ones are fixed.' : undefined
                }
                rows
              >
                {report.errors.map(issue => (
                  <div key={`${issue.path}-${issue.message}`} className="flex gap-3 px-5 py-3 text-xs">
                    <i className="fa-solid fa-circle-xmark mt-0.5 text-red-600 dark:text-red-400" />
                    <span className="text-ui-fg-muted">
                      {issueWhere(issue.path, document.nodes) && (
                        <b className="text-ui-fg font-medium">{issueWhere(issue.path, document.nodes)}: </b>
                      )}
                      {issue.message}
                    </span>
                  </div>
                ))}
                {report.warnings.map(issue => (
                  <div key={`${issue.path}-${issue.message}`} className="flex gap-3 px-5 py-3 text-xs">
                    <i className="fa-solid fa-triangle-exclamation mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span className="text-ui-fg-muted">
                      {issueWhere(issue.path, document.nodes) && (
                        <b className="text-ui-fg font-medium">{issueWhere(issue.path, document.nodes)}: </b>
                      )}
                      {issue.message}
                      {issue.hint ? ` — ${issue.hint}` : ''}
                    </span>
                  </div>
                ))}
              </ViewSection>
            )}
            <ViewSection
              title="Flow"
              description={
                <>
                  What starts it, then each step the server takes. End with an <b>Output</b> step naming what the caller
                  gets back: only the last one that runs is answered.
                </>
              }
            >
              <div className="border-ui-line flex min-h-72 flex-col overflow-hidden rounded-lg border">
                <Workflow
                  nodes={document.nodes}
                  nodeDefinitions={nodeDefinitions}
                  stepType="task"
                  defaultTrigger="call"
                  triggerTitle="When this happens..."
                  callbackTitle="The server does this..."
                  onChange={handleChangeNodes}
                />
              </div>
            </ViewSection>
          </div>
          <aside className="flex min-w-0 flex-col gap-6 @4xl:sticky @4xl:top-0">
            {!action && (
              <ViewSection title="Test run">
                <span className="text-ui-fg-subtle text-xs">
                  Create it first: a test run runs the saved action, the way its trigger would.
                </span>
              </ViewSection>
            )}
            {action && (
              <ActionTestRun
                document={action.document}
                disabled={false}
                disabledReason="Runs the saved version, not unsaved edits."
                onRun={handleRun}
              />
            )}
            {action && <ActionCheck actionId={action.identifier} nodes={document.nodes} />}
            {action && hasWebhook && <ActionWebhookUrl identifier={action.identifier} deployments={deployments} />}
            {action && <ActionEvents actionId={action.identifier} />}
          </aside>
        </div>
      </div>
    </ViewPage>
  );
};

export default ActionForm;
