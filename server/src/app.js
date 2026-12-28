import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { requestContext, globalRateLimit, logger } from './middleware/requestContext.js';
import { AppError } from './errors/AppError.js';
import reviewsRouter from './routes/reviews.js';
import { projectsRouter } from './routes/projects.js';
import accountRouter from './routes/account.js';

// Build the Express app; dependencies can be injected for isolated integration tests.
export function createApp({ db, authClient } = {}) {
  const app = express();
  app.locals.db = db;
  app.locals.authClient = authClient;

  app.use(requestContext);
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin }));
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
  app.use('/api/', globalRateLimit);

  // Liveness and readiness endpoints.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'AI Code Review Assistant' }));
  app.get('/api/ready', (_req, res) => res.json({
    status: 'ok',
    supabase: Boolean(env.supabaseUrl && env.supabaseServiceRoleKey),
    gemini: Boolean(env.geminiApiKey)
  }));

  // Feature routes.
  app.use('/api/reviews', reviewsRouter);
  app.use('/api/projects', projectsRouter(express));
  app.use('/api/account', accountRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

  // Central error handler maps typed errors and hides internal details in production.
  app.use((err, req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: err.message, code: err.code, ...(err.details ? { details: err.details } : {}) });
    }
    (req.log || logger).error({ err }, 'Unhandled request error');
    const message = err?.message || 'Unexpected server error.';
    const detail = process.env.NODE_ENV === 'production' && !/Gemini|Supabase/i.test(message)
      ? 'Something went wrong while processing your request.'
      : message;
    res.status(err?.status || 500).json({ error: detail });
  });

  return app;
}
