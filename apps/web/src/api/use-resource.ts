import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../auth/session';
import { apiError } from './client';

export function useResource<T>(url: string, params?: object) {
  const { request } = useSession();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    data?: T;
    loading: boolean;
    error: string;
  }>({
    loading: true,
    error: '',
  });
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const updateData = useCallback((update: (data: T) => T) => {
    setState((previous) =>
      previous.data === undefined
        ? previous
        : { ...previous, data: update(previous.data) },
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: '' }));
    void request<T>({ url, params, signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted)
          setState({ data, loading: false, error: '' });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState((previous) => ({
            ...previous,
            loading: false,
            error: apiError(error),
          }));
        }
      },
    );
    return () => controller.abort();
  }, [url, params, revision, request]);

  return { ...state, reload, updateData };
}
