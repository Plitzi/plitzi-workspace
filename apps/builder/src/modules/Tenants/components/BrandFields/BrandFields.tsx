import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';

import useSaveTenantsContract from '../../hooks/useSaveTenantsContract';

import type { TenantBrandField, TenantChoiceOption, TenantsContract } from '@plitzi/sdk-shared/tenants';
import type { ChangeEvent } from 'react';

export type BrandFieldsProps = {
  /** `settings.tenants`, valid: the brand fields are its `brand`. */
  contract: TenantsContract;
  /** Only the fields whose name or label holds it — the Variables panel's search. */
  filter?: string;
  /** A new field is being named: the panel's own "New variable", as for the space's and the style's. */
  adding?: boolean;
  onAddingEnd?: () => void;
};

type FieldType = TenantBrandField['type'];

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'color', label: 'Colour' },
  { value: 'image', label: 'Image' },
  { value: 'text', label: 'Text' },
  { value: 'font', label: 'Typeface' },
  { value: 'phone', label: 'Phone' },
  { value: 'email', label: 'Email' },
  { value: 'url', label: 'Address (https)' },
  { value: 'choice', label: 'Choice of options' }
];

const ICONS: Record<FieldType, string> = {
  color: 'fa-solid fa-palette',
  image: 'fa-solid fa-image',
  text: 'fa-solid fa-font',
  font: 'fa-solid fa-text-height',
  phone: 'fa-solid fa-phone',
  email: 'fa-solid fa-envelope',
  url: 'fa-solid fa-link',
  choice: 'fa-solid fa-list-check'
};

/**
 * A choice's options as one line a person edits — `square: Square = 0px, round: Rounded = 12px` — the value, what the
 * editor calls it and, after `=`, the CSS its token takes.
 */
const optionsText = (options: readonly TenantChoiceOption[]): string =>
  options
    .map(option => `${option.value}: ${option.label}${option.css === undefined ? '' : ` = ${option.css}`}`)
    .join(', ');

const optionsOf = (text: string): TenantChoiceOption[] =>
  text
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean)
    .map(entry => {
      const at = entry.indexOf('=');
      const named = at === -1 ? entry : entry.slice(0, at);
      const css = at === -1 ? '' : entry.slice(at + 1).trim();
      const colon = named.indexOf(':');
      const value = (colon === -1 ? named : named.slice(0, colon)).trim();
      const label = colon === -1 ? '' : named.slice(colon + 1).trim();

      return { value, label: label || value, ...(css ? { css } : {}) };
    });

/** A new field of a type, with what that type needs to be valid. */
const fieldOf = (type: FieldType, label: string): TenantBrandField => {
  switch (type) {
    case 'color':
      return { type, label, default: '#1d4ed8' };
    case 'font':
      return { type, label, options: ['Inter'], default: 'Inter' };
    case 'choice':
      return {
        type,
        label,
        options: [
          { value: 'one', label: 'One' },
          { value: 'two', label: 'Two' }
        ],
        default: 'one'
      };
    case 'image':
    case 'text':
    case 'phone':
    case 'email':
    case 'url':
      return { type, label };
  }
};

const defaultOf = (field: TenantBrandField): string => field.default ?? '';

/**
 * What each tenant the space serves may brand (`settings.tenants.brand`): variables of a kind of their own — the
 * space declares each, with its default, and every tenant sets its own value, which a page reads as
 * `{{ tenant.brand.<field> }}`. Saved as it is edited, and only when the platform would take it.
 */
const BrandFields = ({ contract, filter = '', adding = false, onAddingEnd }: BrandFieldsProps) => {
  const { save, problem, setProblem } = useSaveTenantsContract();
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<FieldType>('color');

  const changeField = useCallback(
    (key: string, change: Readonly<Record<string, unknown>>) => {
      const field = contract.brand[key];
      // A change of one property, of the field's own type: `save` checks the field as a whole before anything is kept.
      save({ ...contract, brand: { ...contract.brand, [key]: { ...field, ...change } } });
    },
    [contract, save]
  );

  const handleText = useCallback(
    (key: string, prop: 'label' | 'default' | 'token') => (value: string) =>
      changeField(key, { [prop]: value === '' && prop !== 'label' ? undefined : value }),
    [changeField]
  );

  const handleOptions = useCallback(
    (key: string) => (value: string) =>
      changeField(key, {
        options: value
          .split(',')
          .map(option => option.trim())
          .filter(Boolean)
      }),
    [changeField]
  );

  const handleChoices = useCallback(
    (key: string) => (value: string) => changeField(key, { options: optionsOf(value) }),
    [changeField]
  );

  const handleFeature = useCallback(
    (key: string) => (value: string) => changeField(key, { feature: value === '' ? undefined : value }),
    [changeField]
  );

  const handleFlag = useCallback(
    (key: string, prop: 'scale' | 'pii') => (event: ChangeEvent<HTMLInputElement>) =>
      changeField(key, { [prop]: event.target.checked || undefined }),
    [changeField]
  );

  const handleHead = useCallback(
    (key: string) => (value: string) => changeField(key, { head: value === '' ? undefined : value }),
    [changeField]
  );

  const handleRemove = useCallback(
    (key: string) => () => {
      const { [key]: _removed, ...brand } = contract.brand;
      save({ ...contract, brand });
    },
    [contract, save]
  );

  const handleAdd = useCallback(() => {
    const key = newKey.trim();
    if (!key) {
      setProblem('Name the field first, e.g. "accent". Pages read it as {{ tenant.brand.accent }}.');

      return;
    }

    if (Object.hasOwn(contract.brand, key)) {
      setProblem(`There is already a field named "${key}".`);

      return;
    }

    if (save({ ...contract, brand: { ...contract.brand, [key]: fieldOf(newType, key) } })) {
      setNewKey('');
      onAddingEnd?.();
    }
  }, [contract, newKey, newType, onAddingEnd, save, setProblem]);

  const handleCancel = useCallback(() => {
    setNewKey('');
    setProblem('');
    onAddingEnd?.();
  }, [onAddingEnd, setProblem]);

  const handleNewType = useCallback((value: string) => {
    const type = FIELD_TYPES.find(entry => entry.value === value);
    if (type) {
      setNewType(type.value);
    }
  }, []);

  // The features some plan sells: what a field may be held back to.
  const features = [...new Set(Object.values(contract.plans ?? {}).flatMap(plan => plan.features))];
  const needle = filter.toLowerCase();
  const fields = Object.entries(contract.brand).filter(
    ([key, field]) => key.toLowerCase().includes(needle) || field.label.toLowerCase().includes(needle)
  );

  return (
    <div className="flex min-h-0 grow basis-0 flex-col gap-2 overflow-y-auto">
      <span className="text-ui-fg-subtle text-xs">
        Each tenant sets its own values. Pages read them as <code>{'{{ tenant.brand.<field> }}'}</code>, or get the
        default if a tenant has not set one. A colour with a token becomes the CSS variable <code>--token</code> on the
        tenant’s pages.
      </span>
      {adding && (
        <div className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
          <Input
            size="sm"
            name="newField"
            value={newKey}
            onChange={setNewKey}
            label="Field name"
            placeholder="accent"
            autoFocus
          />
          <Select size="sm" name="newFieldType" value={newType} onChange={handleNewType} label="Type">
            {FIELD_TYPES.map(type => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button size="xs" intent="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" onClick={handleAdd}>
              Add field
            </Button>
          </div>
        </div>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
      {fields.length === 0 && !adding && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-store"
          title={filter ? 'No tenant field matches' : 'No tenant fields yet'}
          description="What each tenant sets for its own pages, such as a name, a logo or a colour."
        />
      )}
      {fields.map(([key, field]) => (
        <div key={key} className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <i className={`${ICONS[field.type]} text-ui-fg-subtle text-xs`} aria-hidden="true" />
              <code className="truncate">{key}</code>
              {field.type === 'color' && field.default && (
                <span
                  className="border-ui-line inline-block h-3 w-3 shrink-0 rounded-full border"
                  style={{ backgroundColor: field.default }}
                  aria-hidden="true"
                />
              )}
            </span>
            <Button size="xs" intent="secondary" onClick={handleRemove(key)} aria-label={`Remove the field ${key}`}>
              Remove
            </Button>
          </div>
          <Input
            size="sm"
            name={`${key}-label`}
            value={field.label}
            onChange={handleText(key, 'label')}
            label="Label"
          />
          <Input
            size="sm"
            name={`${key}-default`}
            value={defaultOf(field)}
            onChange={handleText(key, 'default')}
            label="Default"
          />
          {(field.type === 'color' || field.type === 'image' || field.type === 'choice') && (
            <Input
              size="sm"
              name={`${key}-token`}
              value={field.token ?? ''}
              onChange={handleText(key, 'token')}
              label="Token (CSS variable)"
              placeholder="primary"
            />
          )}
          {field.type === 'font' && (
            <Input
              size="sm"
              name={`${key}-options`}
              value={field.options.join(', ')}
              onChange={handleOptions(key)}
              label="Typefaces offered, separated by commas"
            />
          )}
          {field.type === 'choice' && (
            <Input
              size="sm"
              name={`${key}-choices`}
              value={optionsText(field.options)}
              onChange={handleChoices(key)}
              label="Options, as value: Label = CSS, separated by commas"
              placeholder="square: Square = 0px, round: Rounded = 12px"
            />
          )}
          {features.length > 0 && (
            <Select
              size="sm"
              name={`${key}-feature`}
              value={field.feature ?? ''}
              onChange={handleFeature(key)}
              label="Included in plans with"
            >
              <option value="">Every plan</option>
              {features.map(feature => (
                <option key={feature} value={feature}>
                  {feature}
                </option>
              ))}
            </Select>
          )}
          {(field.type === 'text' || field.type === 'image') && (
            <Select
              size="sm"
              name={`${key}-head`}
              value={field.head ?? ''}
              onChange={handleHead(key)}
              label="In the page's head"
            >
              <option value="">Nowhere</option>
              {field.type === 'text' && <option value="title">The title</option>}
              {field.type === 'image' && <option value="icon">The icon</option>}
              {field.type === 'image' && <option value="image">The share image</option>}
            </Select>
          )}
          {field.type === 'color' && (
            <Checkbox
              size="xs"
              name={`${key}-scale`}
              type="checkbox"
              checked={field.scale === true}
              onChange={handleFlag(key, 'scale')}
              label=" Its shades too (50–950)"
            />
          )}
          <Checkbox
            size="xs"
            name={`${key}-pii`}
            type="checkbox"
            checked={field.pii === true}
            onChange={handleFlag(key, 'pii')}
            label=" Personal data: encrypted, and never shown to visitors"
          />
        </div>
      ))}
    </div>
  );
};

export default BrandFields;
