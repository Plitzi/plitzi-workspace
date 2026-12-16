import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { MODE_WORDS } from '@pmodules/App/models/PublishSheet/helpers';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { configOf, hostingChanged, keptBucketOf } from '../../../../helpers';
import ProviderField from '../ProviderField';

import type { DeployMode, DeployProviderInfo, SpaceTarget, SpaceTargets } from '@plitzi/sdk-shared';
import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';

export type DomainHostingProps = {
  target: SpaceTarget;
  catalog: SpaceTargets;
  onSaved: () => void;
};

const MODES: ChoiceCardsOption<DeployMode>[] = [
  { value: 'ssr', label: MODE_WORDS.ssr, description: 'Plitzi serves every page, rendered on its servers' },
  { value: 'spa', label: MODE_WORDS.spa, description: 'A page that loads the space from Plitzi, on a host of yours' },
  {
    value: 'static',
    label: MODE_WORDS.static,
    description: 'Every page as HTML on a host of yours, deployed with each revision'
  },
  { value: 'selfHosted', label: MODE_WORDS.selfHosted, description: 'A server of yours running @plitzi/sdk-server' }
];

/**
 * Where a domain's site is: served by Plitzi, or a copy of it on a provider — the mode, the provider and its own
 * settings, and what signs in there — each provider's fields as the platform lists them, so a provider added there is
 * offered here without a change to this form.
 */
const DomainHosting = ({ target, catalog, onSaved }: DomainHostingProps) => {
  const { mutate } = useBuilderNetwork();
  const [mode, setMode] = useState<DeployMode>(target.mode);
  const offered = useMemo(() => catalog.providers.filter(provider => provider.modes.includes(mode)), [catalog, mode]);
  const [providerId, setProviderId] = useState<string>(target.provider === 'ssr' ? '' : target.provider);
  const provider: DeployProviderInfo | undefined = offered.find(each => each.id === providerId) ?? offered.at(0);
  const [values, setValues] = useState<Record<string, string>>(() => configOf(target));
  const [credential, setCredential] = useState(target.credential?.identifier ?? '');
  const [bucket, setBucket] = useState(() => keptBucketOf(target));
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const signIn = mode === 'ssr' ? undefined : provider?.signIn;
  const credentialKind = signIn?.kind === 'credential' ? signIn.credential : null;
  const { data: credentials = [] } = useGraphQL(
    credentialKind ? 'SpaceCredentials' : null,
    data => data?.SpaceCredentials.edges,
    { filter: { provider: { eq: credentialKind } } }
  );
  const { data: cdns = [] } = useGraphQL(signIn?.kind === 'bucket' ? 'SpaceCdns' : null, data => data?.SpaceCdns.edges);
  const buckets = useMemo(
    () =>
      signIn?.kind === 'bucket'
        ? cdns
            .filter(cdn => cdn.provider === signIn.cdn)
            .flatMap(cdn =>
              cdn.buckets
                .filter(each => each.visibility === 'public')
                .map(each => ({ value: `${cdn.identifier}/${each.identifier}`, label: `${cdn.name} · ${each.name}` }))
            )
        : [],
    [cdns, signIn]
  );
  const fields = useMemo(
    () => [
      ...(mode === 'ssr' ? [] : (provider?.fields ?? [])),
      ...catalog.targetFields.filter(field => field.modes.includes(mode))
    ],
    [catalog.targetFields, mode, provider]
  );

  const chosenCredential = credential || credentials.at(0)?.identifier || '';
  const chosenBucket = bucket || buckets.at(0)?.value || '';
  const changed = hostingChanged(target, {
    mode,
    provider: provider?.id ?? '',
    values,
    fieldKeys: fields.map(field => field.key),
    ...(credentialKind ? { credential: chosenCredential } : {}),
    ...(signIn?.kind === 'bucket' ? { bucket: chosenBucket } : {})
  });

  const handleMode = useCallback((value: DeployMode) => {
    setMode(value);
    setSaid(undefined);
  }, []);

  const handleProvider = useCallback((value: string) => setProviderId(value), []);

  const handleCredential = useCallback((value: string) => setCredential(value), []);

  const handleBucket = useCallback((value: string) => setBucket(value), []);

  const handleField = useCallback(
    (key: string, value: string) => setValues(current => ({ ...current, [key]: value })),
    []
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaid(undefined);
    const [cdn, bucketId] = chosenBucket.split('/');
    const response = await mutate(
      'SpaceSetTarget',
      {
        domain: target.domain,
        mode,
        ...(mode === 'ssr' || !provider
          ? {}
          : {
              provider: provider.id,
              config: Object.fromEntries(fields.map(field => [field.key, values[field.key] ?? ''])),
              ...(credentialKind && chosenCredential ? { credential: chosenCredential } : {}),
              ...(signIn?.kind === 'bucket' && cdn && bucketId ? { bucket: { cdn, bucket: bucketId } } : {})
            })
      },
      true
    );
    setSaving(false);
    if (response.result) {
      setSaid({ tone: 'success', words: response.result.message });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'It was not saved.') });
    }
  }, [
    chosenBucket,
    chosenCredential,
    credentialKind,
    fields,
    mode,
    mutate,
    onSaved,
    provider,
    signIn,
    target.domain,
    values
  ]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="domain-hosting"
      title="Where it is served"
      description="Plitzi’s servers, or a copy of the site on a provider of yours, deployed with each publish."
      footer={
        <div className="flex w-full justify-end">
          <Button size="sm" disabled={saving || !changed} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <ChoiceCards name="mode" label="How it serves the space" options={MODES} value={mode} onChange={handleMode} />

      {mode !== 'ssr' && (
        <div className="flex flex-col gap-1">
          <Select size="sm" name="provider" label="Provider" value={provider?.id ?? ''} onChange={handleProvider}>
            {offered.map(each => (
              <option key={each.id} value={each.id}>
                {each.label}
              </option>
            ))}
          </Select>
          {provider && <span className="text-ui-fg-subtle text-xs">{provider.description}</span>}
        </div>
      )}

      {mode !== 'ssr' && provider && !provider.atomic && (
        <Notice tone="caution">
          {`${provider.label} replaces the files one by one: while a deploy uploads, a visitor may get some of each version.`}
        </Notice>
      )}

      {credentialKind && credentials.length > 0 && (
        <Select size="sm" name="credential" label="Signs in with" value={credential} onChange={handleCredential}>
          {credentials.map(each => (
            <option key={each.identifier} value={each.identifier}>
              {each.name}
            </option>
          ))}
        </Select>
      )}
      {credentialKind && credentials.length === 0 && (
        <Notice tone="caution">
          {`The space has no ${provider?.label ?? ''} credential yet: add one in Resources → Credentials, then come back.`}
        </Notice>
      )}

      {signIn?.kind === 'bucket' && buckets.length > 0 && (
        <Select size="sm" name="bucket" label="Bucket" value={bucket} onChange={handleBucket}>
          {buckets.map(each => (
            <option key={each.value} value={each.value}>
              {each.label}
            </option>
          ))}
        </Select>
      )}
      {signIn?.kind === 'bucket' && buckets.length === 0 && (
        <Notice tone="caution">
          {`The space has no public ${signIn.cdn.toUpperCase()} bucket: add one in Resources → CDNs.`}
        </Notice>
      )}

      {fields.map(field => (
        <ProviderField key={field.key} field={field} value={values[field.key] ?? ''} onChange={handleField} />
      ))}

      {said && <Notice tone={said.tone}>{said.words}</Notice>}
    </ViewSection>
  );
};

export default DomainHosting;
