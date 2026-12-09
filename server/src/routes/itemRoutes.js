import { Router } from 'express'
import { FieldValue } from 'firebase-admin/firestore'
import { VALID_CATEGORIES } from '../constants/categories.js'
import { getFirebaseAdmin } from '../config/firebaseAdmin.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { uploadSingleImage } from '../middleware/uploadMiddleware.js'
import {
  createSignedImageUrls,
  deletePrivateImage,
  uploadPrivateImage,
} from '../services/storageService.js'
import { analyzeItemFromStorage } from '../services/geminiVisionService.js'
import { runMatchingForItem } from '../services/matchingService.js'
import { createNotification } from '../services/notificationService.js'
import {
  isValidDocId,
  serializeDoc,
  sortDescByDateField,
} from '../utils/firestoreHelpers.js'
import { sanitizeText } from '../utils/security.js'

const router = Router()

function buildItemsQuery({ db, collectionName, ownerField, userUid, mineOnly, categoryFilter }) {
  let query = db.collection(collectionName)
  // Apply at most one equality filter so Firestore automatic single-field indexes suffice
  if (mineOnly) {
    query = query.where(ownerField, '==', userUid)
  } else if (categoryFilter !== 'All' && VALID_CATEGORIES.has(categoryFilter)) {
    query = query.where('category', '==', categoryFilter)
  }
  return query.limit(40).get()
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const typeFilter = ['lost', 'found'].includes(req.query.type)
      ? req.query.type
      : 'all'
    const categoryFilter = req.query.category ? String(req.query.category) : 'All'
    const q = sanitizeText(req.query.q || '', 80).toLowerCase()
    const mineOnly = req.query.mine === 'true'

    const { db } = getFirebaseAdmin()
    const querySpecs = []

    if (typeFilter === 'all' || typeFilter === 'lost') {
      querySpecs.push({ type: 'lost', collectionName: 'lostItems', ownerField: 'ownerUid' })
    }
    if (typeFilter === 'all' || typeFilter === 'found') {
      querySpecs.push({ type: 'found', collectionName: 'foundItems', ownerField: 'finderUid' })
    }

    const snapshots = await Promise.all(
      querySpecs.map((spec) =>
        buildItemsQuery({
          db,
          collectionName: spec.collectionName,
          ownerField: spec.ownerField,
          userUid: req.user.uid,
          mineOnly,
          categoryFilter,
        })
      )
    )

    const results = []
    snapshots.forEach((snap, idx) => {
      const { type } = querySpecs[idx]
      snap.docs.forEach((doc) => results.push(serializeDoc(doc, { type })))
    })

    const filtered = results.filter((item) => {
      if (mineOnly) {
        const owner = item.type === 'lost' ? item.ownerUid : item.finderUid
        if (owner !== req.user.uid) return false
      }
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false
      }
      if (q) {
        const hay = `${item.title} ${item.description} ${item.brand || ''} ${item.color || ''} ${
          item.aiAnalysis?.objectType || ''
        } ${item.aiAnalysis?.brandOrModel || ''} ${
          (item.aiAnalysis?.distinctiveFeatures || []).join(' ')
        }`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    sortDescByDateField(filtered, 'createdAt')

    const topItems = filtered.slice(0, 30)
    const signedUrlMap = await createSignedImageUrls(
      topItems.map((item) => item.imagePath),
      900
    )

    const enriched = topItems.map((item) => ({
      ...item,
      signedImageUrl: signedUrlMap.get(item.imagePath) || null,
    }))

    return res.json({ ok: true, items: enriched })
  } catch (error) {
    return next(error)
  }
})

router.post('/', requireAuth, uploadSingleImage('image'), async (req, res, next) => {
  let uploadedImagePath = null

  try {
    const type = req.body?.type === 'found' ? 'found' : 'lost'
    const title = sanitizeText(req.body?.title, 120)
    const category = VALID_CATEGORIES.has(req.body?.category)
      ? req.body.category
      : 'Other'
    const color = sanitizeText(req.body?.color, 50)
    const brand = sanitizeText(req.body?.brand, 60)
    const location = sanitizeText(req.body?.location, 80)
    const date = sanitizeText(req.body?.date, 20) || new Date().toISOString().slice(0, 10)
    const description = sanitizeText(req.body?.description, 800)
    const secretClue = sanitizeText(req.body?.secretClue, 300)

    if (title.length < 3) {
      return res.status(400).json({ error: 'Title must be at least 3 characters.' })
    }
    if (description.length < 10) {
      return res.status(400).json({
        error: 'Description must be at least 10 characters for reliable matching.',
      })
    }
    if (!location) {
      return res.status(400).json({ error: 'Campus location is required.' })
    }
    if (type === 'found' && !req.file) {
      return res.status(400).json({
        error: 'Found item reports require an uploaded image for Gemini Vision analysis.',
      })
    }

    const { db } = getFirebaseAdmin()
    const collectionName = type === 'lost' ? 'lostItems' : 'foundItems'
    const ownerField = type === 'lost' ? 'ownerUid' : 'finderUid'

    // Duplicate submission protection within 60 seconds
    const recentSnap = await db
      .collection(collectionName)
      .where(ownerField, '==', req.user.uid)
      .limit(10)
      .get()
    const nowMs = Date.now()
    const duplicate = recentSnap.docs.find((d) => {
      const data = d.data()
      const createdMs = data.createdAt?.toMillis?.() || 0
      return (
        data.title?.toLowerCase() === title.toLowerCase() &&
        nowMs - createdMs < 60 * 1000
      )
    })
    if (duplicate) {
      return res.status(409).json({
        error: 'A report with the same title was just submitted. Please wait before submitting again.',
      })
    }

    // 1. Upload image permanently to private Supabase bucket
    let uploadInfo = null
    if (req.file) {
      uploadInfo = await uploadPrivateImage({
        buffer: req.file.buffer,
        mimeType: req.file.verifiedMimeType || req.file.mimetype,
        userUid: req.user.uid,
      })
      uploadedImagePath = uploadInfo.imagePath
    }

    // 2. Backend downloads image from Supabase and runs Gemini Vision extraction
    const visionResult = await analyzeItemFromStorage({
      imagePath: uploadedImagePath,
      reportType: type,
      title,
      category,
      color,
      brand,
      description,
      location,
    })

    // 3. Persist item metadata + AI analysis to Firestore
    const itemRef = db.collection(collectionName).doc()
    const itemPayload = {
      id: itemRef.id,
      type,
      [ownerField]: req.user.uid,
      reporterName: req.user.name || req.user.email || 'Campus User',
      title,
      category: visionResult.publicAnalysis.category || category,
      userSelectedCategory: category,
      color: color || visionResult.publicAnalysis.primaryColor || '',
      brand: brand || visionResult.publicAnalysis.brandOrModel || '',
      location,
      date,
      description,
      imagePath: uploadedImagePath,
      imageMimeType: uploadInfo?.mimeType || null,
      imageSizeBytes: uploadInfo?.sizeBytes || null,
      aiAnalysis: visionResult.publicAnalysis,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }

    await Promise.all([
      itemRef.set(itemPayload),
      // Store private clues strictly server-side
      db.collection('privateItemClues').doc(itemRef.id).set({
        itemId: itemRef.id,
        itemType: type,
        ownerUid: req.user.uid,
        secretClue,
        privateVerificationHints: visionResult.privateVerificationHints || [],
        createdAt: FieldValue.serverTimestamp(),
      }),
    ])

    // 4. Run Agent 2 Intelligent Matching (with automatic broad-search replanning)
    const traceSteps = [
      {
        agentName: 'Agent 1 — Intake & Vision',
        phase: 'TOOL_CALL',
        toolName: uploadedImagePath ? 'upload_supabase_and_analyze_gemini' : 'analyze_text_gemini',
        summary: uploadedImagePath
          ? `Stored image privately at ${uploadedImagePath} (${uploadInfo.sizeBytes} bytes), retrieved from Supabase, and extracted visual attributes via Gemini.`
          : 'Classified lost item text attributes via Gemini.',
      },
    ]

    let matchResult = await runMatchingForItem({
      sourceType: type,
      sourceItem: itemPayload,
      broadenSearch: false,
    })

    traceSteps.push({
      agentName: 'Agent 2 — Intelligent Matching',
      phase: 'OBSERVATION',
      toolName: 'run_multimodal_matcher',
      summary: `Strict category search checked ${matchResult.candidatesChecked} candidate(s) and found ${matchResult.matchesCreated.length} match(es).`,
    })

    if (matchResult.candidatesChecked === 0 && itemPayload.category !== 'Other') {
      traceSteps.push({
        agentName: 'Agent 2 — Intelligent Matching',
        phase: 'REPLAN',
        toolName: 'run_multimodal_matcher',
        summary: 'Zero candidates in strict category; replanning with broadenSearch=true across all active campus items.',
      })
      matchResult = await runMatchingForItem({
        sourceType: type,
        sourceItem: itemPayload,
        broadenSearch: true,
      })
      traceSteps.push({
        agentName: 'Agent 2 — Intelligent Matching',
        phase: 'OBSERVATION',
        toolName: 'run_multimodal_matcher',
        summary: `Broadened search checked ${matchResult.candidatesChecked} candidate(s) and found ${matchResult.matchesCreated.length} potential match(es).`,
      })
    }

    // 5. Notify relevant users about matches >= 50%, save task history, and batch trace logs concurrently
    const taskRef = db.collection('agentTasks').doc()
    const logsBatch = db.batch()
    const nowIso = new Date().toISOString()

    traceSteps.forEach((step, idx) => {
      const logRef = db.collection('agentActivityLogs').doc()
      logsBatch.set(logRef, {
        taskId: taskRef.id,
        userUid: req.user.uid,
        stepIndex: idx + 1,
        ...step,
        createdAt: nowIso,
        serverTimestamp: FieldValue.serverTimestamp(),
      })
    })

    const notificationPromises = matchResult.matchesCreated
      .filter((match) => match.score >= 50)
      .map((match) => {
        const notifyTarget = type === 'lost' ? match.finderUid : match.lostOwnerUid
        return createNotification({
          recipientUid: notifyTarget,
          type: 'potential_match',
          title: `Potential Match (${match.score}%)`,
          message: `TRACE AI found a ${match.confidenceLabel} between "${match.lostSnapshot.title}" and "${match.foundSnapshot.title}".`,
          relatedMatchId: match.id,
        })
      })

    await Promise.all([
      ...notificationPromises,
      taskRef.set({
        id: taskRef.id,
        userUid: req.user.uid,
        goal: `Auto-investigate ${type} report: ${title}`,
        planSteps: [
          'Validate & store image privately in Supabase',
          'Retrieve image and extract visual features with Gemini',
          'Save report metadata to Firestore',
          'Run multimodal matching & notify candidates',
        ],
        status: 'completed',
        currentAgent: 'Agent 2 — Intelligent Matching',
        finalSummary: `Saved ${type} item "${title}" and found ${matchResult.matchesCreated.length} potential match(es).`,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      }),
      logsBatch.commit(),
    ])

    return res.status(201).json({
      ok: true,
      item: {
        ...itemPayload,
        createdAt: new Date().toISOString(),
        signedImageUrl: uploadInfo?.signedUrl || null,
      },
      matches: matchResult.matchesCreated,
      taskId: taskRef.id,
      traceSteps,
    })
  } catch (error) {
    if (uploadedImagePath) {
      await deletePrivateImage(uploadedImagePath).catch(() => {})
    }
    return next(error)
  }
})

router.delete('/:type/:id', requireAuth, async (req, res, next) => {
  try {
    if (!['lost', 'found'].includes(req.params.type)) {
      return res.status(400).json({ error: 'Invalid item type.' })
    }
    if (!isValidDocId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid item id.' })
    }

    const type = req.params.type
    const col = type === 'lost' ? 'lostItems' : 'foundItems'
    const ownerField = type === 'lost' ? 'ownerUid' : 'finderUid'
    const { db } = getFirebaseAdmin()

    const docRef = db.collection(col).doc(req.params.id)
    const snap = await docRef.get()
    if (!snap.exists) {
      return res.status(404).json({ error: 'Item not found.' })
    }

    const data = snap.data()
    if (data[ownerField] !== req.user.uid) {
      return res.status(403).json({ error: 'Only the reporter can delete this item.' })
    }

    if (data.imagePath) {
      await deletePrivateImage(data.imagePath).catch(() => {})
    }
    await Promise.all([
      docRef.delete(),
      db.collection('privateItemClues').doc(req.params.id).delete().catch(() => {}),
    ])

    return res.json({ ok: true })
  } catch (error) {
    return next(error)
  }
})

export default router
