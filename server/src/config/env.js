import 'dotenv/config';

// List of environment variables needed for the main app features to work.
const required = ['GEMINI_API_KEY', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
for (const key of required) {
  // Warn early during startup so missing configuration is easy to spot.
  if (!process.env[key]) console.warn(`[config] ${key} is not set. Add it to server/.env before using the related feature.`);
}

// Centralized, typed access to environment configuration used across the server.
export const env = {
  // Port where the Express API server listens.
  port: Number(process.env.PORT || 5000),
  // Frontend URL allowed by CORS.
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Google Gemini API key (kept on the server only).
  geminiApiKey: process.env.GEMINI_API_KEY,
  // Gemini model name; can be overridden if a project uses a different model.
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  // Supabase project URL.
  supabaseUrl: process.env.SUPABASE_URL,
  // Public/anon key used for auth token verification.
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  // Service role key used for trusted server-side database operations.
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY
};
