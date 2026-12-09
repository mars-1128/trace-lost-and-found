import crypto from 'node:crypto'
import { env } from '../config/env.js'
import { getSupabaseClient } from '../config/supabase.js'
import { isValidStoragePath } from '../utils/security.js'

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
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

  const signedUrl = await createSignedImageUrl(imagePath, 900)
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

export async function createSignedImageUrl(imagePath, expiresInSeconds = 900) {
  if (!imagePath) return null
  if (!isValidStoragePath(imagePath)) return null

  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from(env.supabaseBucket)
    .createSignedUrl(imagePath, expiresInSeconds)

  if (error || !data?.signedUrl) {
    return null
  }
  return data.signedUrl
}

export async function deletePrivateImage(imagePath) {
  if (!isValidStoragePath(imagePath)) return
  const supabase = getSupabaseClient()
  await supabase.storage.from(env.supabaseBucket).remove([imagePath])
}
