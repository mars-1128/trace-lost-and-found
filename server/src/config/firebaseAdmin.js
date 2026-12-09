import fs from 'node:fs'
import path from 'node:path'
import admin from 'firebase-admin'
import { env, SERVER_ROOT } from './env.js'

let initError = null

export function parseServiceAccountJson(rawJson) {
  let cleaned = rawJson.trim()
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
  ) {
    cleaned = cleaned.slice(1, -1).trim()
  }

  const parsed = JSON.parse(cleaned)
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
  }
  return parsed
}

function loadServiceAccount() {
  if (env.firebaseServiceAccountJson) {
    return parseServiceAccountJson(env.firebaseServiceAccountJson)
  }

  const candidatePaths = []
  if (env.firebaseServiceAccountPath) {
    candidatePaths.push(
      path.isAbsolute(env.firebaseServiceAccountPath)
        ? env.firebaseServiceAccountPath
        : path.resolve(SERVER_ROOT, env.firebaseServiceAccountPath)
    )
  }
  // Render Secret Files mount automatically under /etc/secrets/<filename>
  candidatePaths.push('/etc/secrets/firebase-service-account.json')
  candidatePaths.push(path.resolve(SERVER_ROOT, 'firebase-service-account.json'))

  for (const candidate of candidatePaths) {
    if (candidate && fs.existsSync(candidate)) {
      return parseServiceAccountJson(fs.readFileSync(candidate, 'utf8'))
    }
  }

  throw new Error(
    'Missing Firebase Admin credentials. Set FIREBASE_SERVICE_ACCOUNT_JSON or upload Render Secret File firebase-service-account.json.'
  )
}

export function getFirebaseAdmin() {
  if (admin.apps.length > 0) {
    return { admin, auth: admin.auth(), db: admin.firestore() }
  }
  if (initError) {
    throw initError
  }

  try {
    const serviceAccount = loadServiceAccount()
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    })
    return { admin, auth: admin.auth(), db: admin.firestore() }
  } catch (error) {
    initError = error
    throw error
  }
}

export async function checkFirebaseConnection() {
  try {
    const { auth, db } = getFirebaseAdmin()
    await auth.listUsers(1)
    await db.collection('_healthchecks').limit(1).get()
    return { ok: true, service: 'firebase-admin (Auth + Firestore)' }
  } catch (error) {
    return {
      ok: false,
      service: 'firebase-admin (Auth + Firestore)',
      error: error.message,
    }
  }
}
