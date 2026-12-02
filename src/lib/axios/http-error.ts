import { isAxiosError, isCancel } from 'axios';

export type HttpErrorKind = 'http' | 'network' | 'timeout' | 'canceled' | 'unknown';

/** One field-level problem reported by the API (`error.details.fields[]`). */
export interface ApiFieldError {
  /** Dotted path of the offending field, e.g. `applicant.phone`. */
  field: string;
  /** Stable, language-independent code. */
  code: string;
  /** Localized message, when the API provides one. */
  message: string | null;
}

interface HttpErrorParams {
  message: string;
  kind: HttpErrorKind;
  status?: number | null;
  data?: unknown;
  cause?: unknown;
  code?: string | null;
  serverMessage?: string | null;
  fieldErrors?: ApiFieldError[];
  details?: unknown;
  requestId?: string | null;
  retryAfterSeconds?: number | null;
}

/**
 * The only error type the HTTP layer rejects with. Callers inspect `kind`,
 * `status` and the API's stable `code` instead of Axios internals.
 */
export class HttpError extends Error {
  override readonly name = 'HttpError';
  readonly kind: HttpErrorKind;
  /** HTTP status code, or `null` when no response was received. */
  readonly status: number | null;
  /** Raw response body, if any. */
  readonly data: unknown;
  /** Stable API error code (`error.code`), e.g. `INVALID_CREDENTIALS`. */
  readonly code: string | null;
  /** Localized message from the API (`error.message`), in the request language. */
  readonly serverMessage: string | null;
  readonly fieldErrors: readonly ApiFieldError[];
  /** Raw `error.details` (client-safe data such as `maxActiveSessions`). */
  readonly details: unknown;
  readonly requestId: string | null;
  /** Seconds from the `Retry-After` header (429 answers). */
  readonly retryAfterSeconds: number | null;

  constructor(params: HttpErrorParams) {
    super(params.message, { cause: params.cause });
    this.kind = params.kind;
    this.status = params.status ?? null;
    this.data = params.data;
    this.code = params.code ?? null;
    this.serverMessage = params.serverMessage ?? null;
    this.fieldErrors = params.fieldErrors ?? [];
    this.details = params.details;
    this.requestId = params.requestId ?? null;
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
  }

  get isClientError(): boolean {
    return this.status !== null && this.status >= 400 && this.status < 500;
  }

  get isServerError(): boolean {
    return this.status !== null && this.status >= 500;
  }
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toFieldError(value: unknown): ApiFieldError | null {
  if (!isRecord(value) || typeof value.field !== 'string' || typeof value.code !== 'string') {
    return null;
  }
  return {
    field: value.field,
    code: value.code,
    message: typeof value.message === 'string' ? value.message : null,
  };
}

/**
 * `details` is either `{ fields: [...] }` (validation, localized messages) or,
 * for a few address errors, a plain array of `{ field, code }` (not localized).
 */
function readFieldErrors(details: unknown): ApiFieldError[] {
  const raw = Array.isArray(details) ? details : isRecord(details) ? details.fields : undefined;
  if (!Array.isArray(raw)) return [];
  return raw.map(toFieldError).filter((entry): entry is ApiFieldError => entry !== null);
}

/** Reads the documented error envelope `{ success: false, error: { code, message, … } }`. */
function readErrorEnvelope(data: unknown) {
  if (!isRecord(data) || data.success !== false || !isRecord(data.error)) return null;
  const { code, message, requestId, details } = data.error;
  if (typeof code !== 'string') return null;

  return {
    code,
    serverMessage: typeof message === 'string' ? message : null,
    requestId: typeof requestId === 'string' ? requestId : null,
    details,
    fieldErrors: readFieldErrors(details),
  };
}

function readRetryAfter(headers: unknown): number | null {
  if (!isRecord(headers)) return null;
  const value = headers['retry-after'];
  const seconds = typeof value === 'string' || typeof value === 'number' ? Number(value) : NaN;
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : null;
}

const TIMEOUT_CODES = new Set(['ECONNABORTED', 'ETIMEDOUT']);

/** Normalizes anything thrown during a request into an `HttpError`. */
export function toHttpError(error: unknown): HttpError {
  if (isHttpError(error)) return error;

  if (isCancel(error)) {
    return new HttpError({ message: 'Request was canceled', kind: 'canceled', cause: error });
  }

  if (isAxiosError(error)) {
    if (error.response) {
      const envelope = readErrorEnvelope(error.response.data);
      return new HttpError({
        message: envelope?.serverMessage ?? `Request failed with status ${error.response.status}`,
        kind: 'http',
        status: error.response.status,
        data: error.response.data,
        cause: error,
        retryAfterSeconds: readRetryAfter(error.response.headers),
        ...envelope,
      });
    }

    if (error.code && TIMEOUT_CODES.has(error.code)) {
      return new HttpError({ message: 'Request timed out', kind: 'timeout', cause: error });
    }

    return new HttpError({ message: 'Network error', kind: 'network', cause: error });
  }

  return new HttpError({
    message: error instanceof Error ? error.message : 'Unknown error',
    kind: 'unknown',
    cause: error,
  });
}

/** True when the error carries one of the given API codes. */
export function hasErrorCode(error: unknown, ...codes: string[]): error is HttpError {
  return isHttpError(error) && error.code !== null && codes.includes(error.code);
}
