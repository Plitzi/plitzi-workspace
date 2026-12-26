import clsx from 'clsx';
import { use, useCallback, useEffect } from 'react';

import { createStoreHook } from '@plitzi/nexus/react';
import { InteractionsContext } from '@plitzi/sdk-interactions';
import { isHtmlTag } from '@plitzi/sdk-shared/helpers';
import { usePlitzi } from '@plitzi/sdk-shared/hooks';

import Label from './components/Label';
import { VISUALLY_HIDDEN } from './components/visuallyHidden';
import declaration from './declaration';
import { autocompleteOf } from './helpers/autofill';
import { fieldText } from './helpers/fieldText';
import { isChecked } from './helpers/isChecked';
import withFieldValue from './hocs/withFieldValue';
import Checkbox from './inputs/Checkbox';
import FileInput from './inputs/FileInput';
import Hidden from './inputs/Hidden';
import Input from './inputs/Input';
import Select from './inputs/Select';
import Textarea from './inputs/Textarea';
import { CHECK_SUBTYPES, INPUT_SUBTYPES } from './subTypes';
import withElement from '../../../Element/hocs/withElement';
import useElement from '../../../Element/hooks/useElement';
import RootElement from '../../../Element/RootElement';
import { anchorInRows, RowAnchorContext } from '../../../Element/RowAnchor';

import type { AutofillField } from './helpers/autofill';
import type { FormControlSubType } from './subTypes';
import type { FormContextValue } from '../Form';
import type { InteractionsContextValue } from '@plitzi/sdk-interactions';
import type { ChangeEvent, RefObject } from 'react';

export type FormControlProps = {
  ref: RefObject<HTMLElement>;
  className: string;
  subType: FormControlSubType;
  name: string;
  label: string;
  /**
   * Keeps `label` out of sight while it still names the field — for a field whose design already says what it is for:
   * a search box with a magnifier, a colour swatch. Without a label a screen reader or a browser agent finds an unnamed
   * box; a placeholder names only a text field, and only until something is typed.
   */
  hideLabel: boolean;
  placeholder: string;
  /** A `file` field's offer, as the browser reads `accept`: `image/png,image/jpeg`, `.pdf`. `''` for any file. */
  accept: string;
  /**
   * What the browser may fill in: `true` lets it decide (on a password field, the account's current password), `false`
   * asks it not to, and a token names what the field holds — `username`, `new-password`, `one-time-code`, `email`…
   * (`AUTOFILL_FIELDS`), which is what a password manager reads to fill a sign-in and to save a new password.
   */
  autoComplete: boolean | AutofillField;
  /**
   * Takes the focus as it appears — a search box opened by a shortcut is typed into at once. With the control's
   * container shown only while wanted (`loadStrategy: 'visible'`), it appears each time it is opened.
   */
  autoFocus: boolean;
  disabled: boolean;
  options: { label: string; value: string }[];
  /** Optional unless it says so, as an HTML field is: a required field left empty stops the submit. */
  required: boolean;
  /**
   * The rules a value has to meet before the form submits, checked by the form at submit time and by the control when
   * it loses focus. `0` and `''` mean no rule. See `validateField` for what each one says when it is broken.
   *
   * Each `…Message` is the sentence shown under the control when that rule is broken, in the site's language; empty
   * falls back to an English one. `formatMessage` speaks for the shape the control's own type asks of its value — an
   * address, for an `email` — so it is one attribute however many types come to have a shape.
   */
  requiredMessage: string;
  minLength: number;
  minLengthMessage: string;
  maxLength: number;
  maxLengthMessage: string;
  /** A `number` field's least and greatest value and its step, as numbers are written: `''` for none. */
  min: string;
  minMessage: string;
  max: string;
  maxMessage: string;
  step: string;
  formatMessage: string;
  pattern: string;
  patternMessage: string;
  /** The `name` of another control in the same form this one has to repeat — a password confirmation, typically. */
  matches: string;
  matchesMessage: string;
  readOnly: boolean;
  /** Text for every type but `file`, whose value is the `File` picked. */
  value: string | File;
  error: string;
  /**
   * Supplied by `withFieldValue`, with or without a form around the control.
   *
   * Inside a form the value is the form's; outside one it is the control's own, so a select that filters a screen
   * works on its own — nothing to submit, and its `onChange` is the whole event. Validation only runs inside a form.
   */
  handleChange?: (
    e: ChangeEvent<HTMLInputElement> | ChangeEvent<HTMLSelectElement> | ChangeEvent<HTMLTextAreaElement>
  ) => void;
  handleValidate?: () => void;
};

const FormControl = ({
  ref,
  className = '',
  subType = 'text',
  name = '',
  label = '',
  hideLabel = false,
  placeholder = '',
  accept = '',
  autoComplete = true,
  autoFocus = false,
  disabled = false,
  options = [],
  required = false,
  maxLength = 0,
  min = '',
  max = '',
  step = '',
  readOnly = false,
  // HOC
  value = '', // HOC Managed
  error = '', // HOC Managed
  handleChange,
  handleValidate
}: FormControlProps) => {
  const {
    id,
    rootId,
    visible,
    definition: { styleSelectors }
  } = useElement();
  const {
    settings: { previewMode }
  } = usePlitzi();
  const { interactionsManager } = use<InteractionsContextValue>(InteractionsContext);
  const { useStore } = createStoreHook<{ runtime?: { sources?: { form?: FormContextValue } } }>();
  const [form] = useStore('runtime.sources.form');

  /**
   * A control that can drive something on its own.
   *
   * Until this, a field could only ever speak to the form around it: everything it knew went into `values` and left
   * on submit. That makes a select which FILTERS a screen impossible to author — there is nothing to submit, and the
   * change itself is the whole event.
   *
   * The value is handed over already read off the element, so a flow writes `{{ <trigger>.value }}` without knowing
   * whether it came from a checkbox or a text box.
   */

  const handleChangeInteraction = useCallback(
    (e: ChangeEvent<HTMLInputElement> | ChangeEvent<HTMLSelectElement> | ChangeEvent<HTMLTextAreaElement>) => {
      // The form's own bookkeeping first, so a flow reading the form's values sees this change and not the one before.
      handleChange?.(e);
      if (!previewMode) {
        return;
      }

      const { target } = e;
      // A switch is a checkbox too, announced as one that switches.
      const checkable = isHtmlTag(target, 'input') && target.type === 'checkbox';
      const picked = isHtmlTag(target, 'input') && target.type === 'file' ? (target.files?.[0] ?? null) : undefined;
      const value = picked !== undefined ? picked : checkable ? target.checked : target.value;
      void interactionsManager.interactionTrigger(id, 'onChange', { value, name });
    },
    [handleChange, previewMode, interactionsManager, id, name]
  );
  const registerField = form?.registerField;
  const unregisterField = form?.unregisterField;
  const isCheck = CHECK_SUBTYPES.includes(subType);
  // A hidden input has nothing to label, and the default label is a word rather than an empty string — so
  // authoring one without remembering to blank it puts "Label" and a box on the page above a field nobody can
  // see. The control itself is `display: none` in a real render; only the builder shows a placeholder for it.
  const isHidden = subType === 'hidden';
  // Every time it is shown — a search bar opened a second time takes the focus again — and never in the builder.
  const focusWhenShown = autoFocus && previewMode && visible;
  const labelHidden = hideLabel && previewMode;
  // One id a control, in the page: a list draws its row once per item, every control with the same element id, and every
  // row's label then named the first row's input. Inside a row the row's name follows (`…_price-luna`), as an anchor's.
  const rows = use(RowAnchorContext);
  const controlId = anchorInRows(`${rootId}_${id}`, rows);
  const errorId = error && previewMode ? `${controlId}_error` : undefined;
  const text = fieldText(value);
  const checkControl = isCheck && (
    <Checkbox
      variant={subType === 'switch' ? 'switch' : 'checkbox'}
      id={controlId}
      name={name}
      checked={isChecked(value)}
      className={styleSelectors.input}
      required={required}
      disabled={disabled}
      onChange={handleChangeInteraction}
      onValidate={handleValidate}
      errorId={errorId}
    />
  );

  useEffect(() => {
    if (!registerField || !unregisterField) {
      return undefined;
    }

    registerField({ name, path: name });

    return () => unregisterField(name);
  }, [name, registerField, unregisterField]);

  return (
    <RootElement
      ref={ref}
      interactionTriggers={declaration.triggers}
      className={clsx(
        'plitzi-component__form-control',
        { 'form-control--invalid': error && previewMode, [`plitzi-component__form-control-${subType}`]: subType },
        className
      )}
    >
      {!isCheck && !isHidden && label && (
        <Label
          targetInput={controlId}
          previewMode={previewMode}
          className={styleSelectors.label}
          requiredClassName={styleSelectors.requiredMark}
          type={subType}
          required={required}
          hidden={labelHidden}
        >
          {label}
        </Label>
      )}
      {isCheck && label && (
        <Label
          targetInput={controlId}
          previewMode={previewMode}
          className={styleSelectors.label}
          requiredClassName={styleSelectors.requiredMark}
          type={subType}
          required={required}
        >
          {checkControl}
          {labelHidden && <span style={VISUALLY_HIDDEN}>{label}</span>}
          {!labelHidden && label}
        </Label>
      )}
      {isCheck && !label && checkControl}
      {INPUT_SUBTYPES.includes(subType) && (
        <Input
          id={controlId}
          name={name}
          value={text}
          type={subType}
          className={styleSelectors.input}
          fieldClassName={styleSelectors.field}
          iconClassName={styleSelectors.icon}
          placeholder={placeholder}
          autoComplete={autocompleteOf(autoComplete, subType, previewMode !== false)}
          autoFocus={focusWhenShown}
          required={required}
          maxLength={maxLength}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          readOnly={readOnly || !previewMode}
          onChange={handleChangeInteraction}
          onValidate={handleValidate}
          errorId={errorId}
        />
      )}
      {subType === 'hidden' && (
        <Hidden
          id={controlId}
          name={name}
          value={text}
          required={required}
          disabled={disabled}
          previewMode={previewMode}
        />
      )}
      {subType === 'select' && (
        <Select
          id={controlId}
          name={name}
          onChange={handleChangeInteraction}
          onValidate={handleValidate}
          errorId={errorId}
          value={text}
          className={styleSelectors.input}
          fieldClassName={styleSelectors.field}
          placeholder={placeholder}
          autoFocus={focusWhenShown}
          required={required}
          disabled={disabled}
          options={options}
        />
      )}
      {subType === 'textarea' && (
        <Textarea
          id={controlId}
          name={name}
          value={text}
          className={styleSelectors.input}
          placeholder={placeholder}
          autoFocus={focusWhenShown}
          required={required}
          maxLength={maxLength}
          disabled={disabled}
          readOnly={readOnly}
          onChange={handleChangeInteraction}
          onValidate={handleValidate}
          errorId={errorId}
        />
      )}
      {subType === 'file' && (
        <FileInput
          id={controlId}
          name={name}
          accept={accept}
          chosen={value instanceof File ? value : undefined}
          className={styleSelectors.input}
          fieldClassName={styleSelectors.field}
          required={required}
          disabled={disabled}
          previewMode={previewMode}
          onChange={handleChangeInteraction}
          onValidate={handleValidate}
          errorId={errorId}
        />
      )}
      {error && (
        <div id={errorId} role="alert" className={clsx('form-control__error-message', styleSelectors.error)}>
          {error}
        </div>
      )}
    </RootElement>
  );
};

export default withElement(withFieldValue(FormControl));

export { FormControl };
