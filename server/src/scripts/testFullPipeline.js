import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import dotenv from 'dotenv'
import { env, SERVER_ROOT } from '../config/env.js'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { deletePrivateImage } from '../services/storageService.js'

const ROOT_ENV_PATH = path.resolve(SERVER_ROOT, '..', '.env')
const TEST_PORT = 5059
const BASE_URL = `http://localhost:${TEST_PORT}`

function readWebApiKey() {
  const parsed = dotenv.parse(fs.readFileSync(ROOT_ENV_PATH, 'utf8'))
  return parsed.VITE_FIREBASE_API_KEY.trim()
}

function crc32(buf) {
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i]
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

// Create a crisp 96x96 navy-blue & silver PNG image cleanly in memory (zero native deps)
function createTestItemPng() {
  const width = 96
  const height = 96
  const raw = Buffer.alloc((1 + width * 3) * height)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3)
    raw[rowStart] = 0 // filter none
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3
      const isCaseBody = x >= 16 && x <= 80 && y >= 22 && y <= 74
      const isSilverStripe = isCaseBody && y >= 45 && y <= 50
      if (isSilverStripe) {
        raw[px] = 215
        raw[px + 1] = 222
        raw[px + 2] = 232
      } else if (isCaseBody) {
        raw[px] = 24
        raw[px + 1] = 48
        raw[px + 2] = 112
      } else {
        raw[px] = 240
        raw[px + 1] = 244
        raw[px + 2] = 248
      }
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  const idat = zlib.deflateSync(raw)

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

async function waitForServer(url, attempts = 25) {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(`${url}/api/health`)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('Express server failed to start')
}

async function signUpUser(apiKey, email, password) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message || 'SignUp failed')
  return data
}

async function run() {
  const apiKey = readWebApiKey()
  const stamp = Date.now()
  const finderAuth = await signUpUser(apiKey, `trace.finder.${stamp}@example.com`, 'TracePass123!')
  const ownerAuth = await signUpUser(apiKey, `trace.owner.${stamp}@example.com`, 'TracePass123!')

  const cleanupState = {
    uids: [finderAuth.localId, ownerAuth.localId],
    imagePaths: [],
    lostIds: [],
    foundIds: [],
    matchIds: [],
    verificationIds: [],
    taskIds: [],
  }

  const serverProc = spawn(process.execPath, ['src/index.js'], {
    cwd: SERVER_ROOT,
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: 'pipe',
  })

  try {
    await waitForServer(BASE_URL)
    console.log('[1/8] Express server ready for full end-to-end test')

    // 1. Security: unauthenticated item creation & spoofed file bytes
    const unauthPost = await fetch(`${BASE_URL}/api/items`, { method: 'POST' })
    assert.equal(unauthPost.status, 401, 'Unauthenticated POST /api/items must return 401')

    const spoofForm = new FormData()
    spoofForm.append('type', 'found')
    spoofForm.append('title', 'Spoofed file test')
    spoofForm.append('category', 'Earbuds')
    spoofForm.append('location', 'Main Library')
    spoofForm.append('description', 'Testing that fake executable bytes are rejected cleanly.')
    spoofForm.append(
      'image',
      new Blob([Buffer.from('MZfake-exe-payload')], { type: 'image/jpeg' }),
      'fake.jpg'
    )
    const spoofRes = await fetch(`${BASE_URL}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${finderAuth.idToken}` },
      body: spoofForm,
    })
    assert.equal(spoofRes.status, 400, 'Spoofed file signature must return 400')
    console.log('[2/8] Security checks passed (401 auth guard + 400 magic-byte upload guard)')

    // 2. Upload Found Item -> Private Supabase Storage -> Gemini Vision -> Firestore
    const pngBuffer = createTestItemPng()
    const foundForm = new FormData()
    foundForm.append('type', 'found')
    foundForm.append('title', 'Navy Blue Sony Earbuds Case')
    foundForm.append('category', 'Earbuds')
    foundForm.append('color', 'Navy Blue')
    foundForm.append('brand', 'Sony')
    foundForm.append('location', 'Main Library')
    foundForm.append(
      'description',
      'Found a navy blue wireless earbuds charging case with silver accent near Main Library 2nd floor desk.'
    )
    foundForm.append('secretClue', 'Gold star sticker inside the charging lid')
    foundForm.append(
      'image',
      new Blob([pngBuffer], { type: 'image/png' }),
      'earbuds-case.png'
    )

    const foundRes = await fetch(`${BASE_URL}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${finderAuth.idToken}` },
      body: foundForm,
    })
    const foundJson = await foundRes.json()
    assert.equal(foundRes.status, 201, `Found report failed: ${JSON.stringify(foundJson)}`)
    assert.ok(foundJson.item?.id, 'Expected found item ID')
    assert.ok(foundJson.item?.imagePath?.startsWith('items/'), 'Expected private Supabase path')
    assert.ok(foundJson.item?.signedImageUrl, 'Expected short-lived signed URL')
    assert.equal(foundJson.item?.aiAnalysis?.analyzedWithImage, true, 'Expected Gemini Vision image analysis')

    cleanupState.foundIds.push(foundJson.item.id)
    cleanupState.imagePaths.push(foundJson.item.imagePath)
    if (foundJson.taskId) cleanupState.taskIds.push(foundJson.taskId)

    // Verify signed URL serves image, while unauthenticated public bucket URL is denied
    const signedFetch = await fetch(foundJson.item.signedImageUrl)
    assert.equal(signedFetch.status, 200, 'Signed URL must serve private image')
    const publicAttempt = await fetch(
      `${env.supabaseUrl}/storage/v1/object/public/${env.supabaseBucket}/${foundJson.item.imagePath}`
    )
    assert.ok(publicAttempt.status >= 400, 'Private Supabase bucket must block unauthenticated public access')
    console.log('[3/8] Upload -> Supabase Private Bucket -> Gemini Vision -> Firestore verified')

    // 3. Verify secretClue is NOT exposed in public GET /api/items
    const listRes = await fetch(`${BASE_URL}/api/items?type=found`, {
      headers: { Authorization: `Bearer ${ownerAuth.idToken}` },
    })
    const listJson = await listRes.json()
    assert.equal(listRes.status, 200)
    const listedFound = listJson.items.find((i) => i.id === foundJson.item.id)
    assert.ok(listedFound, 'Found item must appear in listings')
    assert.equal(listedFound.secretClue, undefined, 'secretClue must never leak in public listings')

    // 4. Submit Lost Item -> Triggers AI Multimodal Matching -> Notification
    const lostForm = new FormData()
    lostForm.append('type', 'lost')
    lostForm.append('title', 'Lost Navy Blue Sony Wireless Earbuds Case')
    lostForm.append('category', 'Earbuds')
    lostForm.append('color', 'Navy Blue')
    lostForm.append('brand', 'Sony')
    lostForm.append('location', 'Main Library')
    lostForm.append(
      'description',
      'Lost my navy blue Sony earbuds charging case with silver stripe at Main Library 2nd floor.'
    )
    lostForm.append('secretClue', 'Small gold star sticker inside lid')

    const lostRes = await fetch(`${BASE_URL}/api/items`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerAuth.idToken}` },
      body: lostForm,
    })
    const lostJson = await lostRes.json()
    assert.equal(lostRes.status, 201, `Lost report failed: ${JSON.stringify(lostJson)}`)
    cleanupState.lostIds.push(lostJson.item.id)
    if (lostJson.taskId) cleanupState.taskIds.push(lostJson.taskId)

    assert.ok(lostJson.matches?.length >= 1, 'Expected at least 1 AI match candidate')
    const topMatch = lostJson.matches[0]
    cleanupState.matchIds.push(topMatch.id)
    assert.ok(topMatch.score >= 50 && topMatch.score <= 95, `Expected realistic score, got ${topMatch.score}`)
    assert.ok(topMatch.matchingReasons?.length > 0, 'Expected matching reasons')
    assert.ok(topMatch.foundSnapshot?.signedImageUrl, 'Expected signed image URL on match card')
    console.log(`[4/8] Multimodal AI Matching succeeded (score=${topMatch.score}%, label=${topMatch.confidenceLabel})`)

    // Check finder notification
    const notifRes = await fetch(`${BASE_URL}/api/notifications`, {
      headers: { Authorization: `Bearer ${finderAuth.idToken}` },
    })
    const notifJson = await notifRes.json()
    assert.ok(notifJson.notifications?.length >= 1, 'Expected match notification for finder')
    console.log('[5/8] Match notification verified for finder')

    // 5. Agent 3 Ownership Verification (no secret leak + evaluation + confirmation)
    const verCreateRes = await fetch(`${BASE_URL}/api/verifications`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ matchId: topMatch.id }),
    })
    const verCreateJson = await verCreateRes.json()
    assert.equal(
      verCreateRes.status,
      201,
      `POST /api/verifications failed (${verCreateRes.status}): ${JSON.stringify(verCreateJson)}`
    )
    const verification = verCreateJson.verification
    cleanupState.verificationIds.push(verification.id)
    const questionsBlob = JSON.stringify(verification.questions).toLowerCase()
    assert.equal(questionsBlob.includes('gold star'), false, 'Questions must NOT leak the secret answer')

    const submitRes = await fetch(`${BASE_URL}/api/verifications/${verification.id}/submit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        answers: verification.questions.map((q) => ({
          questionId: q.id,
          answer:
            'It is a navy blue Sony wireless earbuds charging case with a silver horizontal stripe, lost near the Main Library 2nd floor desk, and there is a small gold star sticker inside the charging lid.',
        })),
      }),
    })
    const submitJson = await submitRes.json()
    assert.equal(submitRes.status, 200)
    assert.ok(
      submitJson.verification.evaluationScore >= 70,
      `Expected score >= 70, got ${submitJson.verification.evaluationScore} (questions=${JSON.stringify(
        verification.questions
      )}, reasoning=${submitJson.verification.evaluationReasoning})`
    )

    const confirmRes = await fetch(`${BASE_URL}/api/verifications/${verification.id}/confirm`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${finderAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ approved: true }),
    })
    const confirmJson = await confirmRes.json()
    assert.equal(confirmRes.status, 200)
    assert.ok(confirmJson.recovery?.id, 'Confirming verification must create recovery record')
    console.log('[6/8] Ownership Verification (zero-leak challenge + AI rubric + human confirmation) passed')

    // 6. Human Approval Gate & Recovery Flow
    const bypassRecoverRes = await fetch(`${BASE_URL}/api/recoveries/${confirmJson.recovery.id}/approve`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'mark_recovered' }),
    })
    assert.equal(bypassRecoverRes.status, 400, 'Must reject recovery finalization before human handoff approval')

    const approveRes = await fetch(`${BASE_URL}/api/recoveries/${confirmJson.recovery.id}/approve`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${finderAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'approve_handoff',
        handoffLocation: 'Main Library Security Desk',
      }),
    })
    const approveJson = await approveRes.json()
    assert.equal(approveRes.status, 200)
    assert.equal(approveJson.recovery.approvedByHuman, true)
    assert.ok(approveJson.recovery.handoffCode?.startsWith('TRC-'))

    const finalRecoverRes = await fetch(`${BASE_URL}/api/recoveries/${confirmJson.recovery.id}/approve`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'mark_recovered' }),
    })
    const finalRecoverJson = await finalRecoverRes.json()
    assert.equal(finalRecoverRes.status, 200)
    assert.equal(finalRecoverJson.recovery.stage, 'recovered')
    console.log('[7/8] Human Approval Gate & Guided Recovery completion verified')

    // 7. Live Multi-Agent Orchestrator with Gemini Function Calling
    const agentRes = await fetch(`${BASE_URL}/api/agent/run`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ownerAuth.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        goal: 'Inspect my reported items in Firestore and summarize their status.',
        planSteps: [
          'Call inspect_user_items for my reports',
          'Summarize observations and final status',
        ],
      }),
    })
    const agentJson = await agentRes.json()
    assert.equal(agentRes.status, 201, `Agent run failed: ${JSON.stringify(agentJson)}`)
    if (agentJson.taskId) cleanupState.taskIds.push(agentJson.taskId)
    assert.ok(agentJson.logs.some((l) => l.phase === 'PLAN'), 'Expected PLAN log')
    assert.ok(agentJson.logs.some((l) => l.phase === 'TOOL_CALL'), 'Expected real TOOL_CALL log')
    assert.ok(agentJson.logs.some((l) => l.phase === 'OBSERVATION'), 'Expected OBSERVATION log')
    assert.ok(agentJson.logs.some((l) => l.phase === 'RESULT'), 'Expected RESULT log')
    console.log('[8/8] Live Gemini Function-Calling Agent Trace verified')

    console.log('\nPASS: Complete TRACE End-to-End Pipeline verified!')
  } finally {
    serverProc.kill()
    const { auth, db } = getFirebaseAdmin()

    for (const img of cleanupState.imagePaths) {
      await deletePrivateImage(img).catch(() => {})
    }
    for (const id of cleanupState.lostIds) {
      await db.collection('lostItems').doc(id).delete().catch(() => {})
      await db.collection('privateItemClues').doc(id).delete().catch(() => {})
    }
    for (const id of cleanupState.foundIds) {
      await db.collection('foundItems').doc(id).delete().catch(() => {})
      await db.collection('privateItemClues').doc(id).delete().catch(() => {})
    }
    for (const id of cleanupState.matchIds) {
      await db.collection('potentialMatches').doc(id).delete().catch(() => {})
      await db.collection('recoveryRecords').doc(id).delete().catch(() => {})
    }
    for (const id of cleanupState.verificationIds) {
      await db.collection('verificationRequests').doc(id).delete().catch(() => {})
      await db.collection('privateVerificationRubrics').doc(id).delete().catch(() => {})
    }
    for (const taskId of cleanupState.taskIds) {
      await db.collection('agentTasks').doc(taskId).delete().catch(() => {})
      const logSnap = await db.collection('agentActivityLogs').where('taskId', '==', taskId).get()
      await Promise.all(logSnap.docs.map((d) => d.ref.delete().catch(() => {})))
    }
    for (const uid of cleanupState.uids) {
      const notifSnap = await db.collection('notifications').where('recipientUid', '==', uid).get()
      await Promise.all(notifSnap.docs.map((d) => d.ref.delete().catch(() => {})))
      await db.collection('users').doc(uid).delete().catch(() => {})
      await auth.deleteUser(uid).catch(() => {})
    }
    console.log('Cleaned up all test records, Supabase test image, and Firebase test users.')
  }
}

run().catch((err) => {
  console.error('FAIL:', err)
  process.exit(1)
})
