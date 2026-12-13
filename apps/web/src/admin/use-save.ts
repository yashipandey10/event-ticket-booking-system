import { useRef, useState } from 'react';
import { apiError } from '../api/client';

export function useSave() {
  const running = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(apiError(failure));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, error, run };
}
