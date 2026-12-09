import { env, getEnvStatus } from '../config/env.js'
import { checkFirebaseConnection } from '../config/firebaseAdmin.js'
import { checkSupabaseConnection } from '../config/supabase.js'
import { checkGeminiConnection } from '../config/gemini.js'

function printResult(label, result) {
  const badge = result.ok ? 'PASS' : 'FAIL'
  console.log(`\n[${badge}] ${label}`)
  for (const [key, value] of Object.entries(result)) {
    if (key === 'ok' || key === 'service') continue
    console.log(`  - ${key}: ${value}`)
  }
}

async function run() {
  console.log('=== TRACE Milestone 3 Connection Verification ===')
  console.log('Configured env flags:', getEnvStatus())
  console.log('Target Supabase bucket:', env.supabaseBucket)
  console.log('Target Gemini model:', env.geminiModel)

  const firebase = await checkFirebaseConnection()
  printResult('1. Firebase Admin (Auth + Firestore)', firebase)

  const supabase = await checkSupabaseConnection({ testWrite: true })
  printResult('2. Supabase Storage (Private Bucket + Upload/SignedURL/Download)', supabase)

  const gemini = await checkGeminiConnection()
  printResult('3. Gemini API (Backend SDK)', gemini)

  const allOk = firebase.ok && supabase.ok && gemini.ok
  console.log('\n=== Summary ===')
  console.log(
    allOk
      ? 'All backend service connections passed!'
      : 'One or more connections failed. Fix the missing/invalid credentials in server/.env and re-run.'
  )
  process.exit(allOk ? 0 : 1)
}

run()
