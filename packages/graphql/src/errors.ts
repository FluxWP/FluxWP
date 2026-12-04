/** Error codes of Flux GraphQL (`extensions.code`), see plugins/flx-graphql/includes/kit/errors.php. */
export type FlxErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL'
  | 'PERSISTED_QUERY_NOT_FOUND'
  | 'QUERY_NOT_ALLOWED'
  | 'NETWORK'
  | 'BAD_RESPONSE'
  /** The site answered 502/503/504: maintenance (a plugin update), overload or a proxy timeout. */
  | 'UNAVAILABLE';

export interface GraphQLErrorItem {
  message: string;
  path?: ReadonlyArray<string | number>;
  extensions?: { code?: string; field?: string; data?: unknown; [key: string]: unknown };
}

const KNOWN: ReadonlySet<string> = new Set<FlxErrorCode>([
  'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND', 'INVALID_INPUT', 'CONFLICT', 'RATE_LIMITED', 'INTERNAL',
  'PERSISTED_QUERY_NOT_FOUND', 'QUERY_NOT_ALLOWED', 'NETWORK', 'BAD_RESPONSE', 'UNAVAILABLE',
]);

const STATUS: Record<number, FlxErrorCode> = {
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  429: 'RATE_LIMITED',
  502: 'UNAVAILABLE',
  503: 'UNAVAILABLE',
  504: 'UNAVAILABLE',
};

/** Error code for an HTTP status that carried no GraphQL error (0 = no answer at all). */
export const flxCodeForStatus = (status: number): FlxErrorCode => STATUS[status] ?? (status === 0 ? 'NETWORK' : status >= 500 ? 'INTERNAL' : 'BAD_RESPONSE');

/** A failed GraphQL request: transport error, or `errors` with no usable `data`. */
export class FlxGraphQLError extends Error {
  readonly code: FlxErrorCode;
  readonly field: string | undefined;
  readonly errors: readonly GraphQLErrorItem[];
  readonly status: number;
  readonly operation: string;

  constructor(operation: string, status: number, errors: readonly GraphQLErrorItem[], fallback?: FlxErrorCode) {
    const first = errors[0];
    super(first?.message || fallback || 'GraphQL request failed');
    this.name = 'FlxGraphQLError';
    this.operation = operation;
    this.status = status;
    this.errors = errors;
    const raw = first?.extensions?.code;
    this.code = raw && KNOWN.has(raw) ? (raw as FlxErrorCode) : (fallback ?? STATUS[status] ?? 'INTERNAL');
    this.field = typeof first?.extensions?.field === 'string' ? first.extensions.field : undefined;
  }
}

export const isFlxGraphQLError = (e: unknown): e is FlxGraphQLError => e instanceof FlxGraphQLError;

/**
 * An error that usually goes away by itself: the site is in maintenance (a plugin update), a proxy timed
 * out, the connection dropped or the server was busy. Worth retrying automatically.
 */
export function isFlxTransientError(e: unknown): boolean {
  if (!isFlxGraphQLError(e)) return false;
  return e.code === 'UNAVAILABLE' || e.code === 'NETWORK' || e.code === 'RATE_LIMITED' || (e.code === 'BAD_RESPONSE' && e.status >= 500);
}

/** Errors a screen expects and shows itself (no access, missing item, invalid input): never retried or announced. */
export function isFlxExpectedError(e: unknown): boolean {
  if (!isFlxGraphQLError(e)) return false;
  return e.code === 'FORBIDDEN' || e.code === 'NOT_FOUND' || e.code === 'INVALID_INPUT' || e.code === 'CONFLICT' || e.code === 'QUERY_NOT_ALLOWED';
}

/** Attempts for a transient error: about two and a half minutes with the delays below (a plugin update fits). */
const TRANSIENT_RETRIES = 12;

/**
 * React Query `retry` for GraphQL queries: transient errors are retried for a while, expected ones never,
 * anything else once.
 */
export function flxQueryRetry(failureCount: number, error: unknown): boolean {
  if (isFlxTransientError(error)) return failureCount < TRANSIENT_RETRIES;
  if (isFlxExpectedError(error)) return false;
  if (isFlxGraphQLError(error) && error.status >= 400 && error.status < 500) return false;
  return failureCount < 1;
}

/** React Query `retryDelay`: 1.5 s, 3 s, 6 s, 12 s, then every 15 s. */
export function flxRetryDelay(failureCount: number): number {
  return Math.min(1500 * 2 ** failureCount, 15_000);
}
