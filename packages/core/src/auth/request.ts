import { ApiError } from '../api/client';

/** Bound the HTTP part only. The browser interaction has its own lifetime. */
export async function authRequest<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    return await request(controller.signal);
  } catch (error) {
    if (controller.signal.aborted) throw new ApiError(0, 'timeout', 'Request timed out');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
