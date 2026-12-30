import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

const MAX_RETRIES = 3;
const FIRST_PAUSE_MS = 1000;
/** A longer wait than this is not worth keeping the user in front of a loading message */
const MAX_RETRY_AFTER_MS = 10000;

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** 0 is a network error: no answer arrived */
const TEMPORARY_STATUSES = new Set([0, 502, 503, 504]);
const TOO_MANY_REQUESTS = 429;

/**
 * Retry Interceptor (Functional)
 * Repeats a read that failed for a temporary reason, with a pause of 1, 2 and 4 seconds.
 *
 * - Writes are never repeated: the server may have carried out a request whose answer got lost.
 * - A Retry-After header sets the shortest pause; if it asks for more than 10 seconds, the error
 *   is reported at once.
 * - 429 is repeated only if the server says when.
 *
 * Has to be the last interceptor: the error interceptor replaces the HttpErrorResponse.
 */
export const retryInterceptor: HttpInterceptorFn = (req, next) => {
  if (!SAFE_METHODS.has(req.method)) {
    return next(req);
  }

  return next(req).pipe(
    retry({
      count: MAX_RETRIES,
      delay: (error: unknown, attempt: number) => {
        const pause = pauseBeforeRetry(error, attempt);
        return pause === null ? throwError(() => error) : timer(pause);
      },
    })
  );
};

/** Milliseconds to wait before the next attempt, or null if there should be none */
function pauseBeforeRetry(error: unknown, attempt: number): number | null {
  if (!(error instanceof HttpErrorResponse)) {
    return null;
  }

  const retryAfter = parseRetryAfter(error.headers.get('Retry-After'));
  const mayRetry =
    TEMPORARY_STATUSES.has(error.status) ||
    (error.status === TOO_MANY_REQUESTS && retryAfter !== null);

  if (!mayRetry || (retryAfter ?? 0) > MAX_RETRY_AFTER_MS) {
    return null;
  }
  return Math.max(FIRST_PAUSE_MS * 2 ** (attempt - 1), retryAfter ?? 0);
}

/** Reads the header as seconds or as a date; null if it is missing or unreadable */
function parseRetryAfter(value: string | null): number | null {
  if (!value) {
    return null;
  }
  if (/^\d+$/.test(value.trim())) {
    return Number(value) * 1000;
  }
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}
