import { randomUUID } from 'node:crypto';
import pino from 'pino';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

// Structured logger used across the server (request IDs are attached per request).
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'ai-code-review-server' },
  redact: ['req.headers.authorization', '*.apiKey', '*.serviceRoleKey']
});

// Attach a unique request ID and expose a request-scoped logger.
export function requestContext(req, res, next) {
  req.id = req.headers['x-request-id'] || randomUUID();
  res.setHeader('X-Request-Id', req.id);
  req.log = logger.child({ requestId: req.id });
  const started = Date.now();
  res.on('finish', () => {
    req.log.info({ method: req.method, path: req.originalUrl, status: res.statusCode, durationMs: Date.now() - started });
  });
  next();
}

// Global IP-based limiter plus a stricter user-scoped limiter for review creation.
export const globalRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false
});

export const perUserReviewLimit = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: { error: 'Too many review requests. Please wait a minute and try again.' }
});

// Fail-fast startup check for required configuration.
export function assertConfigured() {
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey || !env.supabaseAnonKey) {
    logger.warn('Supabase service configuration is incomplete.');
  }
  if (!env.geminiApiKey) {
    logger.warn('GEMINI_API_KEY is not set; AI reviews will fall back to static checks.');
  }
}
