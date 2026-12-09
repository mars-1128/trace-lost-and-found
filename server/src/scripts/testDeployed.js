import assert from 'node:assert/strict'

const renderUrl = (process.env.RENDER_URL || '').trim().replace(/\/+$/, '')
const vercelUrl = (process.env.VERCEL_URL || '').trim().replace(/\/+$/, '')

if (!renderUrl || !vercelUrl) {
  console.error(
    'Usage: $env:RENDER_URL="https://your-backend.onrender.com"; $env:VERCEL_URL="https://your-app.vercel.app"; npm run test:deployed --prefix server'
  )
  process.exit(1)
}

async function run() {
  console.log(`Checking deployed Render backend: ${renderUrl}`)
  console.log(`Checking deployed Vercel frontend: ${vercelUrl}`)

  // 1. Render backend health + config check (allow up to 60s for Render free cold start)
  const healthRes = await fetch(`${renderUrl}/api/health`, {
    headers: { Origin: vercelUrl },
  })
  assert.equal(healthRes.status, 200, `Expected 200 from /api/health, got ${healthRes.status}`)
  const healthJson = await healthRes.json()
  assert.equal(healthJson.ok, true)
  assert.equal(healthJson.config?.geminiConfigured, true, 'GEMINI_API_KEY not configured on Render')
  assert.equal(healthJson.config?.supabaseConfigured, true, 'Supabase env vars not configured on Render')
  assert.equal(healthJson.config?.firebaseAdminConfigured, true, 'FIREBASE_SERVICE_ACCOUNT_JSON not configured on Render')

  const allowedOrigin = healthRes.headers.get('access-control-allow-origin')
  assert.equal(
    allowedOrigin,
    vercelUrl,
    `CORS mismatch: expected Access-Control-Allow-Origin=${vercelUrl}, got ${allowedOrigin}`
  )
  console.log('[PASS] Render /api/health, env flags, and Vercel CORS header verified')

  // 2. Render auth guard check
  const unauthRes = await fetch(`${renderUrl}/api/items`)
  assert.equal(unauthRes.status, 401, 'Unauthenticated /api/items must return 401')
  console.log('[PASS] Render auth guard (401) verified')

  // 3. Vercel frontend & SPA rewrite check (/dashboard should serve HTML 200)
  const [homeRes, spaRes] = await Promise.all([
    fetch(`${vercelUrl}/`),
    fetch(`${vercelUrl}/dashboard`),
  ])
  assert.equal(homeRes.status, 200, `Expected 200 from ${vercelUrl}/`)
  assert.equal(spaRes.status, 200, `Expected 200 SPA rewrite from ${vercelUrl}/dashboard`)
  const html = await spaRes.text()
  assert.ok(html.includes('TRACE'), 'Expected TRACE HTML shell on /dashboard')
  console.log('[PASS] Vercel frontend & SPA rewrite routing verified')

  console.log('\nPASS: Deployed Vercel + Render smoke checks succeeded!')
}

run().catch((err) => {
  console.error('FAIL:', err)
  process.exit(1)
})
