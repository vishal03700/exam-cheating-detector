import { HttpErrorResponse } from '@angular/common/http';

type ValidationErrorBag = Record<string, string[] | string>;

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) {
    return fallback;
  }

  const payload = error.error;

  if (typeof payload === 'string' && payload.trim()) {
    return payload;
  }

  if (payload && typeof payload === 'object') {
    const maybeMessage = (payload as { message?: unknown }).message;
    if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
      return maybeMessage;
    }

    const errors = (payload as { errors?: ValidationErrorBag }).errors;
    if (errors) {
      const first = Object.values(errors)[0];
      if (Array.isArray(first) && first[0]) {
        return first[0];
      }
      if (typeof first === 'string') {
        return first;
      }
    }
  }

  if (error.status === 0) {
    return 'Unable to reach the API. Check that the backend is running.';
  }

  return fallback;
}
