import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  SUPABASE_URL: z.url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  ENABLE_EXTERNAL_ANALYZERS: z.enum(['true', 'false']).default('false')
});

const parsed = envSchema.safeParse(process.env);
const allowIncomplete = process.env.NODE_ENV === 'test' || process.env.ALLOW_INCOMPLETE_ENV === 'true';

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`).join('; ');
  if (!allowIncomplete) {
    throw new Error(`[config] Invalid environment configuration: ${issues}. Fix server/.env before starting.`);
  }
  console.warn(`[config] Incomplete environment (allowed by test mode): ${issues}`);
}

const values = parsed.success ? parsed.data : process.env;

export const env = {
  port: Number(values.PORT || 5000),
  clientOrigin: values.CLIENT_ORIGIN || 'http://localhost:5173',
  geminiApiKey: values.GEMINI_API_KEY,
  geminiModel: values.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  supabaseUrl: values.SUPABASE_URL,
  supabaseAnonKey: values.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: values.SUPABASE_SERVICE_ROLE_KEY,
  enableExternalAnalyzers: values.ENABLE_EXTERNAL_ANALYZERS === 'true'
};
