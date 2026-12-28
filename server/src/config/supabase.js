import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

// Admin client uses the service role key for trusted server-side DB reads/writes.
// It is only created when the required Supabase config is present.
export const supabaseAdmin = env.supabaseUrl && env.supabaseServiceRoleKey
  ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      // Disable session persistence because this runs on a server, not a browser.
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    })
  : null;

// Auth client uses the anon key to validate user access tokens sent by the frontend.
export const supabaseAuth = env.supabaseUrl && env.supabaseAnonKey
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
    })
  : null;
