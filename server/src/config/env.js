import fs from 'node:fs'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const fsExists = (p) => fs.existsSync(p)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const SERVER_ROOT = path.resolve(__dirname, '..', '..')

dotenv.config({ path: path.join(SERVER_ROOT, '.env') })

function parseAllowedOrigins(rawOrigin) {
  const value = (rawOrigin || 'http://localhost:5173').trim()
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  allowedOrigins: parseAllowedOrigins(process.env.CLIENT_ORIGIN),
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseSecretKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  supabaseBucket: process.env.SUPABASE_BUCKET_NAME?.trim() || 'trace-item-images',
  firebaseServiceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() || '',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || '',
}

export function isOriginAllowed(origin, allowedOrigins = env.allowedOrigins) {
  if (!origin) return true
  const normalized = origin.trim().replace(/\/+$/, '')
  return allowedOrigins.some((pattern) => {
    if (pattern === normalized) return true
    // Support explicit opt-in wildcard preview origins such as https://*.vercel.app
    if (pattern.startsWith('https://*.')) {
      const suffix = pattern.slice('https://*'.length)
      return normalized.startsWith('https://') && normalized.endsWith(suffix)
    }
    return false
  })
}

export function getEnvStatus() {
  const hasSecretFile =
    fsExists('/etc/secrets/firebase-service-account.json') ||
    Boolean(env.firebaseServiceAccountPath)

  return {
    geminiConfigured: Boolean(env.geminiApiKey && !env.geminiApiKey.startsWith('your_')),
    supabaseConfigured: Boolean(
      env.supabaseUrl &&
        env.supabaseSecretKey &&
        !env.supabaseUrl.includes('your-project-ref') &&
        !env.supabaseSecretKey.startsWith('your_')
    ),
    firebaseAdminConfigured: Boolean(env.firebaseServiceAccountJson || hasSecretFile),
  }
}
