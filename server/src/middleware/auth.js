import { supabaseAuth } from '../config/supabase.js';

// Middleware that protects routes by requiring a valid Supabase user session.
export async function requireAuth(req, res, next) {
  try {
    const authClient = req.app.locals.authClient || supabaseAuth;
    // If auth is not configured, fail clearly instead of crashing.
    if (!authClient) return res.status(503).json({ error: 'Supabase is not configured on the server.' });

    // Read the "Authorization: Bearer <token>" header sent by the frontend.
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });

    // Ask Supabase to validate the token and return the associated user.
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });

    // Attach the authenticated user to the request for downstream route handlers.
    req.user = data.user;
    next();
  } catch (error) {
    // Forward unexpected errors to the central Express error handler.
    next(error);
  }
}
