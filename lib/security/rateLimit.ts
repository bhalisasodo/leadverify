import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import { getServerEnv } from '@/lib/config/env';

const buckets = new Map<string, { count: number; resetAt: number }>();

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') || 'unknown';
}

export function hashClientIp(req: NextRequest): string {
  const ip = getClientIp(req);
  const { ipHashSecret } = getServerEnv();
  return crypto.createHmac('sha256', ipHashSecret).update(ip).digest('hex');
}

/**
 * Sliding-window per-instance rate limiter to protect public endpoints from bursts.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; retryAfterSeconds?: number } {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (entry.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true };
}
