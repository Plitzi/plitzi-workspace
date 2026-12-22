import Button from '@plitzi/plitzi-ui/Button';
import Modal from '@plitzi/plitzi-ui/Modal';

import type { ProviderModalSlot } from '@plitzi/plitzi-ui/Modal';

export type ConfirmTone = 'danger' | 'primary';

/**
 * The buttons of a question asked with `showDialog`: Cancel, then what will be done, by its verb and in red when it takes
 * something away. The kit's own are "Accept" and "Cancel", alike, which leave the person to read the question again.
 *
 * `value` is what `showDialog` resolves with when it is confirmed: with a footer of its own, it hands over none.
 */
const confirmFooter =
  <TValue,>(label: string, value: TValue, tone: ConfirmTone = 'danger'): ProviderModalSlot<TValue> =>
  ({ onSubmit, onClose }) => {
    const handleSubmit = (e: React.MouseEvent) => onSubmit(e, value);

    return (
      <Modal.Footer gap={3} justify="end">
        <Button size="sm" intent="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" intent={tone} onClick={handleSubmit}>
          {label}
        </Button>
      </Modal.Footer>
    );
  };

export default confirmFooter;
