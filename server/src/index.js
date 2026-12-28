import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { supabaseAdmin } from './config/supabase.js';
import reviewsRouter from './routes/reviews.js';

// Create the Express application that exposes the backend API.
const app = express();

// Add basic security headers to HTTP responses.
app.use(helmet());
// Allow only the configured frontend origin to call this API from a browser.
app.use(cors({ origin: env.clientOrigin }));
// Parse JSON request bodies and reject unusually large payloads early.
app.use(express.json({ limit: '1mb' }));
// Log incoming requests in the terminal for local debugging.
app.use(morgan('dev'));
// Limit how many API requests a single client can make per minute.
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }));

// Simple health-check endpoint used to confirm the server is running.
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'AI Code Review Assistant' }));
// Mount all review-related routes under /api/reviews.
app.use('/api/reviews', reviewsRouter);

// Central error handler so route errors return a consistent JSON response.
app.use((err, _req, res, _next) => {
  console.error(err);
  const message = err?.message || 'Unexpected server error.';
  // In production, hide internal details unless the message is a known config issue.
  const detail = process.env.NODE_ENV === 'production' && !/Gemini|Supabase/i.test(message)
    ? 'Something went wrong while processing your request.'
    : message;
  res.status(500).json({ error: detail });
});

// Warn at startup if the database admin client is missing required config.
if (!supabaseAdmin) console.warn('[startup] Supabase service configuration is incomplete.');
// Start listening for HTTP requests on the configured port.
app.listen(env.port, () => console.log(`API server running at http://localhost:${env.port}`));
