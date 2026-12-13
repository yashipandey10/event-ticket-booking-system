import { useRef, useState, type ReactNode } from 'react';
import { apiError } from '../api/client';
import { Notice, Panel } from './feedback';

export function ConfirmAction({
  title,
  confirmLabel,
  busyLabel = 'Working…',
  children,
  action,
  onClose,
  disabled = false,
  onFailure,
}: {
  title: string;
  confirmLabel: string;
  busyLabel?: string;
  children: ReactNode;
  action: () => Promise<void>;
  onClose: () => void;
  disabled?: boolean;
  onFailure?: (error: unknown) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  async function confirm() {
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(apiError(failure));
      onFailure?.(failure);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <Panel title={title}>
      {children}
      {error && <Notice kind="error">{error}</Notice>}
      <div className="actions">
        <button
          className="button button--danger"
          type="button"
          disabled={pending || disabled}
          onClick={() => void confirm()}
        >
          {pending ? busyLabel : confirmLabel}
        </button>
        <button
          className="button button--secondary"
          type="button"
          disabled={pending}
          onClick={onClose}
        >
          Keep it
        </button>
      </div>
    </Panel>
  );
}
