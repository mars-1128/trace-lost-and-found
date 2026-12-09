import fs from 'node:fs'
import path from 'node:path'
import admin from 'firebase-admin'
import { env, SERVER_ROOT } from './env.js'

let initError = null

function loadServiceAccount() {
  if (env.firebaseServiceAccountJson) {
    return JSON.parse(env.firebaseServiceAccountJson)
  }

  if (env.firebaseServiceAccountPath) {
    const resolvedPath = path.isAbsolute(env.firebaseServiceAccountPath)
      ? env.firebaseServiceAccountPath
      : path.resolve(SERVER_ROOT, env.firebaseServiceAccountPath)

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`Firebase service account file not found at ${resolvedPath}`)
    }
    return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'))
  }

  throw new Error(
    'Missing FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON in server/.env'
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
