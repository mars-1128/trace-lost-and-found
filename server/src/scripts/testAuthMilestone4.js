import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
import { SERVER_ROOT } from '../config/env.js'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'

const ROOT_ENV_PATH = path.resolve(SERVER_ROOT, '..', '.env')
const TEST_PORT = 5058
const BASE_URL = `http://localhost:${TEST_PORT}`

function readWebApiKey() {
  if (!fs.existsSync(ROOT_ENV_PATH)) {
    throw new Error(`Missing root .env at ${ROOT_ENV_PATH}`)
  }
  const parsed = dotenv.parse(fs.readFileSync(ROOT_ENV_PATH, 'utf8'))
  if (!parsed.VITE_FIREBASE_API_KEY) {
    throw new Error('VITE_FIREBASE_API_KEY missing in root .env')
  }
  return parsed.VITE_FIREBASE_API_KEY.trim()
}

async function waitForServer(url, attempts = 20) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(`${url}/api/health`)
      if (res.ok) return
    } catch {
      // Wait for Express startup
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('Express server did not become ready in time')
}

async function firebaseRestAuth(endpoint, apiKey, payload) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/${endpoint}?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, returnSecureToken: true }),
    }
  )
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.message || `Firebase Auth error (${res.status})`)
  }
  return data
}

async function run() {
  const apiKey = readWebApiKey()
  const testEmail = `trace.m4.${Date.now()}@example.com`
  const testPassword = 'TraceTestPassword123!'
  let createdUid = null

  const serverProc = spawn(process.execPath, ['src/index.js'], {
    cwd: SERVER_ROOT,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: 'pipe',
  })

  try {
    await waitForServer(BASE_URL)
    console.log('[1/6] Express server ready for auth integration test')

    // 1. Unauthenticated access must fail with 401
    const unauthRes = await fetch(`${BASE_URL}/api/profile`)
    assert.equal(unauthRes.status, 401, 'Unauthenticated /api/profile must return 401')
    console.log('[2/6] Unauthenticated request blocked with HTTP 401')

    // 2. Register test user via Firebase Email/Password
    const signUpData = await firebaseRestAuth('accounts:signUp', apiKey, {
      email: testEmail,
      password: testPassword,
    })
    createdUid = signUpData.localId
    assert.ok(signUpData.idToken, 'Expected Firebase ID token on signUp')
    console.log('[3/6] Firebase Email/Password sign-up succeeded')

    // 3. Verify /api/auth/me and initial /api/profile auto-creation in Firestore
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${signUpData.idToken}` },
    })
    assert.equal(meRes.status, 200)
    const meJson = await meRes.json()
    assert.equal(meJson.user.uid, createdUid)

    const initProfileRes = await fetch(`${BASE_URL}/api/profile`, {
      headers: { Authorization: `Bearer ${signUpData.idToken}` },
    })
    assert.equal(initProfileRes.status, 200)
    const initProfileJson = await initProfileRes.json()
    assert.equal(initProfileJson.profile.email, testEmail)
    console.log('[4/6] Protected /api/auth/me and initial Firestore profile creation passed')

    // 4. Reject invalid profile update (<2 char name)
    const badUpdateRes = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${signUpData.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'A' }),
    })
    assert.equal(badUpdateRes.status, 400, 'Invalid short name must return 400')

    // 5. Save valid profile update
    const updateRes = await fetch(`${BASE_URL}/api/profile`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${signUpData.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Trace Test Student',
        campusId: '2026TEST01',
        department: 'Computer Science',
        notificationPrefs: { matchAlerts: false, requireHumanApproval: true },
      }),
    })
    assert.equal(updateRes.status, 200)
    console.log('[5/6] Profile validation (400) & Firestore update (200) passed')

    // 6. Sign in again and confirm persistence
    const signInData = await firebaseRestAuth('accounts:signInWithPassword', apiKey, {
      email: testEmail,
      password: testPassword,
    })
    const persistedRes = await fetch(`${BASE_URL}/api/profile`, {
      headers: { Authorization: `Bearer ${signInData.idToken}` },
    })
    assert.equal(persistedRes.status, 200)
    const persistedJson = await persistedRes.json()
    assert.equal(persistedJson.profile.name, 'Trace Test Student')
    assert.equal(persistedJson.profile.campusId, '2026TEST01')
    assert.equal(persistedJson.profile.department, 'Computer Science')
    assert.equal(persistedJson.profile.notificationPrefs.matchAlerts, false)
    assert.equal(persistedJson.profile.notificationPrefs.requireHumanApproval, true)
    console.log('[6/6] Re-login & Firestore profile persistence verified')

    console.log('\nPASS: Milestone 4 Authentication & User Profile integration test passed!')
  } finally {
    serverProc.kill()
    if (createdUid) {
      const { auth, db } = getFirebaseAdmin()
      await db.collection('users').doc(createdUid).delete().catch(() => {})
      await auth.deleteUser(createdUid).catch(() => {})
      console.log('Cleaned up temporary test user from Firebase Auth and Firestore.')
    }
  }
}

run().catch((err) => {
  console.error('FAIL:', err)
  process.exit(1)
})
