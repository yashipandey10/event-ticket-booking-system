import { useState, type FormEvent } from 'react';
import type { Event } from '../api/types';
import { wholeNumber } from '../shared/format';
import { Notice, Panel } from '../ui/feedback';
import { useSave } from './use-save';

export function SeatEditor({
  event,
  onSave,
  onClose,
}: {
  event: Event;
  onSave: (seats: number) => Promise<void>;
  onClose: () => void;
}) {
  const [input, setInput] = useState('1');
  const [invalid, setInvalid] = useState(false);
  const { pending, error, run } = useSave();

  function submit(submission: FormEvent) {
    submission.preventDefault();
    const seats = wholeNumber(input);
    setInvalid(seats === undefined);
    if (seats !== undefined) void run(() => onSave(seats));
  }

  return (
    <Panel title={`Add seats to ${event.name}`}>
      <p className="subtle">
        {event.availableSeats} seats currently available.
      </p>
      <form className="form-stack" noValidate onSubmit={submit}>
        <div className="field seat-field">
          <label htmlFor="seat-increment">Seats to add</label>
          <input
            id="seat-increment"
            type="number"
            min={1}
            step={1}
            value={input}
            disabled={pending}
            aria-invalid={invalid}
            aria-describedby={invalid ? 'seat-error' : undefined}
            onChange={(change) => {
              setInput(change.target.value);
              setInvalid(false);
            }}
            required
          />
          {invalid && (
            <p id="seat-error" className="field-error">
              Enter a positive whole number.
            </p>
          )}
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="actions">
          <button
            type="submit"
            className="button button--primary"
            disabled={pending}
          >
            {pending ? 'Adding…' : 'Add seats'}
          </button>
          <button
            type="button"
            className="button button--secondary"
            disabled={pending}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </form>
    </Panel>
  );
}
