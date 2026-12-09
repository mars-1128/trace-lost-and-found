import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { getSupabaseClient } from '../config/supabase.js'
import { isValidStoragePath } from '../utils/security.js'

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

// Bounded in-memory cache for signed image URLs (10-min TTL inside 15-min signature window)
const SIGNED_URL_TTL_SECONDS = 900
const CACHE_TTL_MS = 10 * 60 * 1000
const MAX_CACHE_ENTRIES = 500
const signedUrlCache = new Map()

function getCachedSignedUrl(imagePath) {
  const entry = signedUrlCache.get(imagePath)
  if (!entry) return null
  if (Date.now() >= entry.expiresAt) {
    signedUrlCache.delete(imagePath)
    return null
  }
  return entry.url
}

function setCachedSignedUrl(imagePath, url) {
  if (!url) return
  if (signedUrlCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = signedUrlCache.keys().next().value
    if (oldestKey) signedUrlCache.delete(oldestKey)
  }
  signedUrlCache.set(imagePath, {
    url,
    expiresAt: Date.now() + CACHE_TTL_MS,
  })
}

export function clearSignedUrlCache() {
  signedUrlCache.clear()
}

export async function uploadPrivateImage({ buffer, mimeType, userUid }) {
  const ext = MIME_TO_EXT[mimeType]
  if (!ext) {
    throw Object.assign(new Error('Unsupported image MIME type.'), { status: 400 })
  }

  const supabase = getSupabaseClient()
  const fileId = crypto.randomUUID()
  const imagePath = `items/${userUid}/${fileId}.${ext}`

  const { error } = await supabase.storage
    .from(env.supabaseBucket)
    .upload(imagePath, buffer, {
      contentType: mimeType,
      upsert: false,
    })

  if (error) {
    throw Object.assign(new Error(`Supabase upload failed: ${error.message}`), {
      status: 502,
    })
  }

  const signedUrl = await createSignedImageUrl(imagePath, SIGNED_URL_TTL_SECONDS)
  return {
    imagePath,
    mimeType,
    sizeBytes: buffer.length,
    signedUrl,
  }
}

export async function downloadPrivateImage(imagePath) {
  if (!isValidStoragePath(imagePath)) {
    throw Object.assign(new Error('Invalid storage image path.'), { status: 400 })
  }

  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from(env.supabaseBucket)
    .download(imagePath)

  if (error || !data) {
    throw Object.assign(
      new Error(`Could not retrieve image from Supabase Storage: ${error?.message || 'not found'}`),
      { status: 502 }
    )
  }

  const arrayBuffer = await data.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  const mimeType =
    data.type ||
    (imagePath.endsWith('.png')
      ? 'image/png'
      : imagePath.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg')

  return { buffer, mimeType }
}

export async function createSignedImageUrls(
  imagePaths = [],
  expiresInSeconds = SIGNED_URL_TTL_SECONDS
) {
  const resultMap = new Map()
  const uncached = []

  for (const rawPath of imagePaths) {
    if (!rawPath || !isValidStoragePath(rawPath) || resultMap.has(rawPath)) continue
    const cached = getCachedSignedUrl(rawPath)
    if (cached) {
      resultMap.set(rawPath, cached)
    } else if (!uncached.includes(rawPath)) {
      uncached.push(rawPath)
    }
  }

  if (uncached.length === 0) {
    return resultMap
  }

  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from(env.supabaseBucket)
    .createSignedUrls(uncached, expiresInSeconds)

  if (!error && Array.isArray(data)) {
    for (const entry of data) {
      if (entry?.path && entry?.signedUrl) {
        setCachedSignedUrl(entry.path, entry.signedUrl)
        resultMap.set(entry.path, entry.signedUrl)
      }
    }
  }

  return resultMap
}

export async function createSignedImageUrl(
  imagePath,
  expiresInSeconds = SIGNED_URL_TTL_SECONDS
) {
  if (!imagePath || !isValidStoragePath(imagePath)) return null
  const cached = getCachedSignedUrl(imagePath)
  if (cached) return cached

  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from(env.supabaseBucket)
    .createSignedUrl(imagePath, expiresInSeconds)

  if (error || !data?.signedUrl) {
    return null
  }
  setCachedSignedUrl(imagePath, data.signedUrl)
  return data.signedUrl
}

export async function deletePrivateImage(imagePath) {
  if (!isValidStoragePath(imagePath)) return
  signedUrlCache.delete(imagePath)
  const supabase = getSupabaseClient()
  await supabase.storage.from(env.supabaseBucket).remove([imagePath])
}
