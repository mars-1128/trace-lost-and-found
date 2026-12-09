import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ACCEPTED_IMAGE_TYPES,
  AGENT_ROSTER,
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  MAX_IMAGE_BYTES,
} from '../src/constants/campusData.js'
import { ITEM_CATEGORIES as SERVER_CATEGORIES } from '../server/src/constants/categories.js'
import { optimizeImageForUpload } from '../src/utils/imageOptimizer.js'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('frontend ITEM_CATEGORIES match backend schema categories 1:1', () => {
  assert.deepEqual(ITEM_CATEGORIES, SERVER_CATEGORIES)
  assert.ok(CAMPUS_LOCATIONS.length >= 8)
  assert.equal(AGENT_ROSTER.length, 4)
  assert.deepEqual(ACCEPTED_IMAGE_TYPES, ['image/jpeg', 'image/png', 'image/webp'])
  assert.equal(MAX_IMAGE_BYTES, 5 * 1024 * 1024)
})

test('optimizeImageForUpload handles null and non-browser environments safely', async () => {
  const emptyRes = await optimizeImageForUpload(null)
  assert.deepEqual(emptyRes, {
    file: null,
    optimized: false,
    originalSize: 0,
    finalSize: 0,
  })

  const mockFile = { size: 120000, name: 'earbuds.jpg', type: 'image/jpeg' }
  const fallbackRes = await optimizeImageForUpload(mockFile)
  assert.equal(fallbackRes.file, mockFile)
  assert.equal(fallbackRes.optimized, false)
  assert.equal(fallbackRes.originalSize, 120000)
  assert.equal(fallbackRes.finalSize, 120000)
})

test('frontend code enforces lazy routing, accessibility hooks, and zero leaked secrets', () => {
  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/App.jsx'), 'utf8')
  assert.match(appSource, /lazy\(/)
  assert.match(appSource, /<Suspense/)

  const shellSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/layout/AppShell.jsx'),
    'utf8'
  )
  assert.match(shellSource, /href="#main-content"/)
  assert.match(shellSource, /id="main-content"/)
  assert.match(shellSource, /role="dialog"/)
  assert.match(shellSource, /Escape/)

  const firebaseSource = fs.readFileSync(path.join(ROOT_DIR, 'src/lib/firebase.js'), 'utf8')
  assert.doesNotMatch(firebaseSource, /firebase\/firestore/)

  const srcFiles = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(fullPath)
      else srcFiles.push(fullPath)
    }
  }
  walk(path.join(ROOT_DIR, 'src'))

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8')
    assert.doesNotMatch(content, /sb_secret_/, `Leaked Supabase secret in ${file}`)
    assert.doesNotMatch(content, /GEMINI_API_KEY/, `Unexpected Gemini secret ref in ${file}`)
    assert.doesNotMatch(content, /PRIVATE KEY/, `Leaked private key in ${file}`)
  }

  for (const removed of [
    'src/App.css',
    'src/assets/hero.png',
    'src/assets/react.svg',
    'src/assets/vite.svg',
    'public/icons.svg',
  ]) {
    assert.equal(fs.existsSync(path.join(ROOT_DIR, removed)), false, `Unused asset ${removed} should stay deleted`)
  }
})
