import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback } from 'react';

import { SPACE_EVENT_KINDS } from '@plitzi/sdk-shared/notifications';

import { EVENT_SAID } from '../../../../helpers';

import type { SpaceEventKind } from '@plitzi/sdk-shared/notifications';
import type { ChangeEvent } from 'react';

export type EventPickerProps = { id: string; value: SpaceEventKind[]; onChange: (events: SpaceEventKind[]) => void };

/** Which of the space's events go somewhere: one box each. */
const EventPicker = ({ id, value, onChange }: EventPickerProps) => {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const event = SPACE_EVENT_KINDS.find(each => each === e.target.value);
      if (event) {
        onChange(e.target.checked ? [...value, event] : value.filter(each => each !== event));
      }
    },
    [onChange, value]
  );

  return (
    <fieldset className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-1">
      {SPACE_EVENT_KINDS.map(event => (
        <Checkbox
          key={event}
          size="xs"
          id={`${id}-${event}`}
          label={EVENT_SAID[event]}
          value={event}
          checked={value.includes(event)}
          onChange={handleChange}
        />
      ))}
    </fieldset>
  );
};

export default EventPicker;
