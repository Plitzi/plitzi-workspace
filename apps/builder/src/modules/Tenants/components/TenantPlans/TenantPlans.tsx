import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import { TENANT_PLAN_INTERVALS } from '@plitzi/sdk-shared/tenants';
import EmptyState from '@pmodules/App/components/EmptyState';

import type {
  TenantPlan,
  TenantPlanInterval,
  TenantPlanPrice,
  TenantSecret,
  TenantsContract
} from '@plitzi/sdk-shared/tenants';
import type { ChangeEvent } from 'react';

export type TenantPlansProps = {
  contract: TenantsContract;
  /** Saves the contract as a whole, answering whether the platform took it (`useSaveTenantsContract`). */
  save: (contract: TenantsContract) => boolean;
};

const listOf = (text: string): string[] =>
  text
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean);

/** The first key free among `base`, `base2`, `base3`… */
const freeKey = (taken: Readonly<Record<string, unknown>>, base: string): string => {
  let key = base;
  for (let at = 2; Object.hasOwn(taken, key); at += 1) {
    key = `${base}${String(at)}`;
  }

  return key;
};

/** A price as typed — `12`, `9.5`, `12,50` — or nothing while it is not one. */
const amountOf = (text: string): number | undefined => {
  const amount = Number(text.trim().replace(',', '.'));

  return text.trim() !== '' && Number.isFinite(amount) && amount > 0 ? amount : undefined;
};

const isInterval = (value: string): value is TenantPlanInterval =>
  (TENANT_PLAN_INTERVALS as readonly string[]).includes(value);

/**
 * What the space sells its businesses (`settings.tenants.plans`) and what each keeps sealed for its actions
 * (`settings.tenants.secrets`): each plan's features unlock the brand fields and the secrets that need them, and a page
 * reads them as `{{ tenant.features }}`. One plan is where a business starts; staff move one to another under
 * Businesses.
 */
const TenantPlans = ({ contract, save }: TenantPlansProps) => {
  const plans = useMemo(() => contract.plans ?? {}, [contract.plans]);
  const secrets = useMemo(() => contract.secrets ?? {}, [contract.secrets]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});

  const savePlans = useCallback(
    (next: Record<string, TenantPlan>) => {
      const { plans: _plans, ...rest } = contract;
      save(Object.keys(next).length === 0 ? rest : { ...rest, plans: next });
    },
    [contract, save]
  );

  const saveSecrets = useCallback(
    (next: Record<string, TenantSecret>) => {
      const { secrets: _secrets, ...rest } = contract;
      save(Object.keys(next).length === 0 ? rest : { ...rest, secrets: next });
    },
    [contract, save]
  );

  const handlePlan = useCallback(
    (key: string, change: Partial<TenantPlan>) => savePlans({ ...plans, [key]: { ...plans[key], ...change } }),
    [plans, savePlans]
  );

  const handleDefault = useCallback(
    (key: string) => (event: ChangeEvent<HTMLInputElement>) => {
      if (!event.target.checked) {
        return;
      }

      savePlans(
        Object.fromEntries(
          Object.entries(plans).map(([each, plan]) => {
            const { default: _default, ...rest } = plan;

            return [each, each === key ? { ...rest, default: true } : rest];
          })
        )
      );
    },
    [plans, savePlans]
  );

  // Features are typed as a list, kept as text while being typed: a comma just typed is no feature yet.
  const handleFeatures = useCallback(
    (key: string) => (value: string) => {
      setDrafts(current => ({ ...current, [key]: value }));
      handlePlan(key, { features: listOf(value) });
    },
    [handlePlan]
  );

  // A price is typed as text: an amount being typed (`12,`) is no price yet, and an empty one is none — the plan is
  // then the space's people's to give.
  const handleAmount = useCallback(
    (key: string) => (value: string) => {
      setPrices(current => ({ ...current, [key]: value }));
      const amount = amountOf(value);
      if (value.trim() === '') {
        const { price: _price, ...rest } = plans[key];
        savePlans({ ...plans, [key]: rest });

        return;
      }

      if (amount !== undefined) {
        const price: TenantPlanPrice = { currency: 'EUR', interval: 'month', ...plans[key].price, amount };
        handlePlan(key, { price });
      }
    },
    [handlePlan, plans, savePlans]
  );

  const handlePriceField = useCallback(
    (key: string, change: Partial<Omit<TenantPlanPrice, 'amount'>>) => {
      const price = plans[key].price;
      if (price) {
        handlePlan(key, { price: { ...price, ...change } });
      }
    },
    [handlePlan, plans]
  );

  const handleRemovePlan = useCallback(
    (key: string) => () => {
      const { [key]: _removed, ...rest } = plans;
      savePlans(rest);
    },
    [plans, savePlans]
  );

  const handleAddPlan = useCallback(() => {
    const first = Object.keys(plans).length === 0;
    savePlans({
      ...plans,
      [freeKey(plans, first ? 'free' : 'plan')]: {
        label: first ? 'Free' : 'New plan',
        features: [],
        ...(first ? { default: true } : {})
      }
    });
  }, [plans, savePlans]);

  const handleSecret = useCallback(
    (key: string, change: Partial<TenantSecret>) => saveSecrets({ ...secrets, [key]: { ...secrets[key], ...change } }),
    [saveSecrets, secrets]
  );

  const handleRemoveSecret = useCallback(
    (key: string) => () => {
      const { [key]: _removed, ...rest } = secrets;
      saveSecrets(rest);
    },
    [saveSecrets, secrets]
  );

  const handleAddSecret = useCallback(
    () => saveSecrets({ ...secrets, [freeKey(secrets, 'apiKey')]: { label: 'API key' } }),
    [saveSecrets, secrets]
  );

  const features = [...new Set(Object.values(plans).flatMap(plan => plan.features))];

  return (
    <div className="flex flex-col gap-3">
      {Object.keys(plans).length === 0 ? (
        <EmptyState
          size="panel"
          icon="fa-solid fa-layer-group"
          title="Every business has everything"
          description="Sell plans to hold some fields and secrets back until a business is on one that includes them — payments with Standard, a domain of its own with Pro."
          action={
            <Button size="xs" onClick={handleAddPlan}>
              Sell plans
            </Button>
          }
        />
      ) : (
        <>
          {Object.entries(plans).map(([key, plan]) => (
            <div key={key} className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <code className="truncate text-sm">{key}</code>
                <Button
                  size="xs"
                  intent="secondary"
                  onClick={handleRemovePlan(key)}
                  aria-label={`Remove the plan ${key}`}
                >
                  Remove
                </Button>
              </div>
              <Input
                size="sm"
                name={`plan-${key}-label`}
                value={plan.label}
                onChange={(label: string) => handlePlan(key, { label })}
                label="Called"
              />
              <Input
                size="sm"
                name={`plan-${key}-features`}
                value={drafts[key] ?? plan.features.join(', ')}
                onChange={handleFeatures(key)}
                label="Includes — features, separated by commas"
                placeholder="payments, customDomain"
              />
              {plan.default !== true && (
                <div className="flex flex-wrap items-end gap-2">
                  <Input
                    size="sm"
                    className="grow"
                    name={`plan-${key}-price`}
                    value={prices[key] ?? (plan.price ? String(plan.price.amount) : '')}
                    onChange={handleAmount(key)}
                    label={
                      contract.billing
                        ? 'Price — empty: your people give it'
                        : 'Price — choose how plans are billed first'
                    }
                    placeholder="12"
                    disabled={!contract.billing && !plan.price}
                  />
                  <Input
                    size="sm"
                    className="w-20"
                    name={`plan-${key}-currency`}
                    value={plan.price?.currency ?? 'EUR'}
                    onChange={(currency: string) => handlePriceField(key, { currency: currency.trim().toUpperCase() })}
                    label="Currency"
                    disabled={!plan.price}
                  />
                  <Select
                    size="sm"
                    name={`plan-${key}-interval`}
                    value={plan.price?.interval ?? 'month'}
                    onChange={(interval: string) => {
                      if (isInterval(interval)) {
                        handlePriceField(key, { interval });
                      }
                    }}
                    label="Every"
                    disabled={!plan.price}
                  >
                    {TENANT_PLAN_INTERVALS.map(interval => (
                      <option key={interval} value={interval}>
                        {interval}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <Checkbox
                size="xs"
                name={`plan-${key}-default`}
                type="checkbox"
                checked={plan.default === true}
                onChange={handleDefault(key)}
                label=" Where a business starts"
              />
            </div>
          ))}
          <Button size="xs" intent="secondary" onClick={handleAddPlan} className="self-start">
            Add a plan
          </Button>
        </>
      )}
      <span className="text-ui-fg-subtle text-xs">
        Secrets a business keeps for your actions — the key of its own payment account — sealed, never shown again, and
        read only by a step whose credential is <code>tenant</code>: <code>{'{{ credential.<secret> }}'}</code>.
      </span>
      {Object.entries(secrets).map(([key, secret]) => (
        <div key={key} className="border-ui-line flex flex-wrap items-end gap-2 rounded-sm border px-3 py-2">
          <code className="w-full truncate text-sm">{key}</code>
          <Input
            size="sm"
            className="grow"
            name={`secret-${key}-label`}
            value={secret.label}
            onChange={(label: string) => handleSecret(key, { label })}
            label="Called"
          />
          {features.length > 0 && (
            <Input
              size="sm"
              name={`secret-${key}-feature`}
              value={secret.feature ?? ''}
              onChange={(feature: string) =>
                handleSecret(key, { feature: feature.trim() === '' ? undefined : feature.trim() })
              }
              label="Needs the feature"
              placeholder={features[0]}
            />
          )}
          <Button
            size="sm"
            intent="secondary"
            onClick={handleRemoveSecret(key)}
            aria-label={`Remove the secret ${key}`}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button size="xs" intent="secondary" onClick={handleAddSecret} className="self-start">
        Add a secret
      </Button>
    </div>
  );
};

export default TenantPlans;
