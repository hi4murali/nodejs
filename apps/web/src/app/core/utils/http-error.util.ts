import { HttpErrorResponse } from '@angular/common/http';

export function extractApiErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { message?: string | string[] } | null;
    if (body?.message) {
      return Array.isArray(body.message)
        ? body.message.join(', ')
        : body.message;
    }
    if (err.status === 0) {
      return 'Unable to reach the server. Check that the API is running.';
    }
  }
  return fallback;
}
