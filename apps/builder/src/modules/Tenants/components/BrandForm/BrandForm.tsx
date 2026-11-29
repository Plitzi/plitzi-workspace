import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useMemo, useState } from 'react';

import { checkTenantBrand, featureIncluded } from '@plitzi/sdk-shared/tenants';
import Notice from '@pmodules/App/components/Notice';

import type { TenantBrandField, TenantsContract } from '@plitzi/sdk-shared/tenants';

export type BrandFormProps = {
  contract: TenantsContract;
  /** The values the business set; a field it did not reads its default. */
  values: Readonly<Record<string, unknown>>;
  /** What the business's plan includes: a field needing another is shown, and held back. */
  features?: readonly string[];
  /** Sends the change — `null` puts a field back to its default — and answers what went wrong, if anything did. */
  onSave: (change: Record<string, string | null>) => Promise<string | undefined>;
};

/** The input a field is typed into: what plitzi-ui's offers, the rest checked as text. */
const inputTypeOf = (type: TenantBrandField['type']): 'email' | 'text' => (type === 'email' ? 'email' : 'text');

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * A business's brand as a form drawn from the contract: a field per thing it may set, its default as the hint. Checked
 * here as the server checks it — every problem said at once, nothing sent until all pass.
 */
/** The plans that include a feature, by their labels: what a field held back says it comes with. */
const plansWith = (contract: TenantsContract, feature: string): string =>
  Object.values(contract.plans ?? {})
    .filter(plan => plan.features.includes(feature))
    .map(plan => plan.label)
    .join(' or ');

const NO_FEATURES: readonly string[] = [];

const BrandForm = ({ contract, values, features = NO_FEATURES, onSave }: BrandFormProps) => {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.keys(contract.brand).map(key => [key, textOf(values[key])]))
  );
  const [problems, setProblems] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const change = useMemo(() => {
    const next: Record<string, string | null> = {};
    for (const key of Object.keys(contract.brand)) {
      const before = textOf(values[key]);
      const now = draft[key] ?? '';
      if (now !== before) {
        next[key] = now === '' ? null : now;
      }
    }

    return next;
  }, [contract.brand, draft, values]);

  const handleChange = useCallback(
    (key: string) => (value: string) => {
      setSaved(false);
      setDraft(current => ({ ...current, [key]: value }));
    },
    []
  );

  const handleReset = useCallback(
    (key: string) => () => {
      setSaved(false);
      setDraft(current => ({ ...current, [key]: '' }));
    },
    []
  );

  const handleSave = useCallback(async () => {
    const checked = checkTenantBrand(contract, change, features);
    if (!checked.ok) {
      setProblems(checked.problems);

      return;
    }

    const refused = await onSave(checked.values);
    setProblems(refused ? [refused] : []);
    setSaved(!refused);
  }, [change, contract, features, onSave]);

  const changed = Object.keys(change).length;

  return (
    <div className="flex flex-col gap-2">
      {Object.entries(contract.brand).map(([key, field]) => (
        <div key={key} className="flex items-end gap-2">
          {field.feature !== undefined && !featureIncluded(field, features) ? (
            <Input
              size="sm"
              className="grow"
              name={`brand-${key}`}
              value=""
              disabled
              label={field.label}
              placeholder={`Comes with the ${plansWith(contract, field.feature)} plan`}
            />
          ) : field.type === 'choice' ? (
            <Select
              size="sm"
              className="grow"
              name={`brand-${key}`}
              value={draft[key] ?? ''}
              onChange={handleChange(key)}
              label={field.label}
            >
              <option value="">
                The default — {field.options.find(option => option.value === field.default)?.label ?? field.default}
              </option>
              {field.options.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          ) : field.type === 'font' ? (
            <Select
              size="sm"
              className="grow"
              name={`brand-${key}`}
              value={draft[key] ?? ''}
              onChange={handleChange(key)}
              label={field.label}
            >
              <option value="">{field.default ? `The default — ${field.default}` : 'None'}</option>
              {field.options.map(option => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          ) : (
            <Input
              size="sm"
              className="grow"
              name={`brand-${key}`}
              type={inputTypeOf(field.type)}
              value={draft[key] ?? ''}
              onChange={handleChange(key)}
              label={field.pii ? `${field.label} (personal, sealed)` : field.label}
              placeholder={field.default ?? (field.type === 'image' ? '/assets/logo.svg or https://…' : '')}
            />
          )}
          {field.type === 'color' && (
            <span
              aria-hidden
              className="border-ui-line mb-1 size-6 shrink-0 rounded-sm border"
              // The colour being typed, or the default it falls back to: what the business's pages will show.
              style={{ background: draft[key] || field.default }}
            />
          )}
          {draft[key] !== '' && (
            <Button size="sm" intent="secondary" onClick={handleReset(key)}>
              Default
            </Button>
          )}
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={handleSave} disabled={changed === 0}>
          Save brand
        </Button>
        {saved && <span className="text-ui-fg-subtle text-xs">Saved: its pages show it from the next request.</span>}
      </div>
      {problems.length > 0 && <Notice tone="danger">Nothing was saved. {problems.join(' ')}</Notice>}
    </div>
  );
};

export default BrandForm;
