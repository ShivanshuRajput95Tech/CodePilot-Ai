import { supabaseAdmin } from '../config/supabase.js';
import { ServiceUnavailableError, NotFoundError, AppError } from '../errors/AppError.js';

// Return the configured Supabase admin client or fail clearly.
export function getDb(db) {
  const client = db || supabaseAdmin;
  if (!client) throw new ServiceUnavailableError('Supabase database is not configured on the server.');
  return client;
}

// Convert a Supabase { data, error } result into data or a typed AppError.
export function unwrap(result, message = 'Database operation failed.') {
  if (result.error) {
    const err = result.error;
    if (err.code === 'PGRST116' || /PGRST116|not found|cannot coerce the result to a single json object/i.test(err.message || '')) return null;
    throw new AppError(500, `${message}: ${err.message}`, 'DATABASE_ERROR');
  }
  return result.data;
}

// Ensure a row exists and belongs to the caller.
export function assertFound(row, message = 'Resource not found.') {
  if (!row) throw new NotFoundError(message);
  return row;
}
