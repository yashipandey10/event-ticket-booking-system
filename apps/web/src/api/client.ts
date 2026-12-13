import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
});

export function apiError(error: unknown) {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    return (
      error.response?.data?.error ||
      'Could not reach Eventora. Please try again.'
    );
  }
  return 'Something went wrong. Please try again.';
}

export function statusOf(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}
