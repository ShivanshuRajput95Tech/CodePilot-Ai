import { createClient } from '@supabase/supabase-js';

// Read public Supabase settings from Vite env variables.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Create a browser Supabase client for auth/session calls when config is available.
export const supabase = url && key ? createClient(url, key) : null;
