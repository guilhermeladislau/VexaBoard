import 'server-only';
import { boundIdentityKey, type LimitStatus } from './attempt-limiter';
import { clientIdentity, isTrustedProxyIdentity } from './client-identity';

const DEFAULT_MAX_IDENTITIES = 10_000;
const WINDOW_MS = 60_000;

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxIdentities: number;
  private readonly now: () => number;

  constructor(options: {
    maxRequests: number;
    windowMs?: number;
    maxIdentities?: number;
    now?: () => number;
  }) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs ?? WINDOW_MS;
    this.maxIdentities = options.maxIdentities ?? DEFAULT_MAX_IDENTITIES;
    this.now = options.now ?? (() => Date.now());
  }

  consume(identity: string): LimitStatus {
    if (this.maxRequests <= 0) return { limited: false, retryAfterSeconds: 0 };
    const key = boundIdentityKey(identity);
    const now = this.now();
    const cutoff = now - this.windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (timestamps.length >= this.maxRequests) {
      this.hits.set(key, timestamps);
      const retryAfterMs = timestamps[0]! + this.windowMs - now;
      return { limited: true, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
    }

    timestamps.push(now);
    this.hits.delete(key);
    this.hits.set(key, timestamps);
    this.enforceCapacity(cutoff);
    return { limited: false, retryAfterSeconds: 0 };
  }

  reset(): void {
    this.hits.clear();
  }

  private enforceCapacity(cutoff: number): void {
    if (this.hits.size <= this.maxIdentities) return;
    for (const [key, timestamps] of this.hits) {
      if (this.hits.size <= this.maxIdentities) break;
      if (timestamps.every((ts) => ts <= cutoff)) this.hits.delete(key);
    }
    while (this.hits.size > this.maxIdentities) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  if (!/^\d+$/.test(trimmed)) return fallback;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export function resolveAiRateLimitPerMin(): number {
  return parseNonNegativeInt(process.env.VEXABOARD_AI_RATE_LIMIT_PER_MIN, 60);
}

export function resolveAuthRateLimitPerMin(): number {
  return parseNonNegativeInt(process.env.VEXABOARD_AUTH_RATE_LIMIT_PER_MIN, 30);
}

export function resolveUploadRateLimitPerMin(): number {
  return parseNonNegativeInt(process.env.VEXABOARD_UPLOAD_RATE_LIMIT_PER_MIN, 120);
}

export function resolveMaxAssetUploadBytes(): number {
  return parseNonNegativeInt(process.env.VEXABOARD_MAX_ASSET_UPLOAD_BYTES, 50 * 1024 * 1024);
}

export function resolveMaxCoursesPerOwner(isPublicMode: boolean): number {
  return parseNonNegativeInt(process.env.VEXABOARD_MAX_COURSES_PER_OWNER, isPublicMode ? 200 : 0);
}

export function resolveMaxDailyRunsPerOwner(isPublicMode: boolean): number {
  return parseNonNegativeInt(process.env.VEXABOARD_MAX_DAILY_RUNS_PER_OWNER, isPublicMode ? 50 : 0);
}

const limiters = new Map<string, { limit: number; instance: SlidingWindowRateLimiter }>();

function getLimiter(bucket: string, maxRequests: number): SlidingWindowRateLimiter {
  const existing = limiters.get(bucket);
  if (existing && existing.limit === maxRequests) return existing.instance;
  const created = new SlidingWindowRateLimiter({ maxRequests });
  limiters.set(bucket, { limit: maxRequests, instance: created });
  return created;
}

export function resetAbuseControlLimitersForTests(): void {
  limiters.clear();
}

export function checkOwnerAiRateLimit(ownerId: string): Response | undefined {
  const limit = resolveAiRateLimitPerMin();
  if (limit <= 0) return undefined;
  const status = getLimiter('ai', limit).consume(ownerId);
  if (!status.limited) return undefined;
  return Response.json(
    {
      success: false,
      errorCode: 'RATE_LIMITED',
      error: 'Too many requests. Please wait before trying again.',
    },
    { status: 429, headers: { 'retry-after': String(status.retryAfterSeconds) } },
  );
}

export function checkOwnerUploadRateLimit(ownerId: string): Response | undefined {
  const limit = resolveUploadRateLimitPerMin();
  if (limit <= 0) return undefined;
  const status = getLimiter('upload', limit).consume(ownerId);
  if (!status.limited) return undefined;
  return Response.json(
    {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many asset uploads. Please wait before trying again.',
      },
    },
    { status: 429, headers: { 'retry-after': String(status.retryAfterSeconds) } },
  );
}

export function checkAuthIpRateLimit(request: Request): Response | undefined {
  if (!isTrustedProxyIdentity()) return undefined;
  const limit = resolveAuthRateLimitPerMin();
  if (limit <= 0) return undefined;
  const id = clientIdentity(request);
  const status = getLimiter('auth', limit).consume(id);
  if (!status.limited) return undefined;
  return Response.json(
    {
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
      },
    },
    {
      status: 429,
      headers: {
        'retry-after': String(status.retryAfterSeconds),
        'cache-control': 'no-store',
      },
    },
  );
}
