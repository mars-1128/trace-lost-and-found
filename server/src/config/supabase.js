import { createClient } from '@supabase/supabase-js'
import { env } from './env.js'

let cachedClient = null

export function getSupabaseClient() {
  if (!env.supabaseUrl || !env.supabaseSecretKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env')
  }

  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  }
  return cachedClient
}

export async function checkSupabaseConnection({ testWrite = false } = {}) {
  try {
    const supabase = getSupabaseClient()
    const { data: bucket, error: bucketError } = await supabase.storage.getBucket(
      env.supabaseBucket
    )
    if (bucketError) {
      throw new Error(bucketError.message)
    }

    const details = {
      bucket: bucket.name,
      isPrivate: bucket.public === false,
    }

    if (testWrite) {
      const testPath = `_healthchecks/ping-${Date.now()}.txt`
      const payload = Buffer.from('trace-supabase-check', 'utf8')

      const { error: uploadErr } = await supabase.storage
        .from(env.supabaseBucket)
        .upload(testPath, payload, { contentType: 'text/plain', upsert: true })
      if (uploadErr) throw new Error(`Upload failed: ${uploadErr.message}`)

      const { data: signedData, error: signErr } = await supabase.storage
        .from(env.supabaseBucket)
        .createSignedUrl(testPath, 60)
      if (signErr || !signedData?.signedUrl) {
        throw new Error(`Signed URL failed: ${signErr?.message || 'no URL returned'}`)
      }

      const { data: downloaded, error: downloadErr } = await supabase.storage
        .from(env.supabaseBucket)
        .download(testPath)
      if (downloadErr || !downloaded) {
        throw new Error(`Download failed: ${downloadErr?.message || 'empty body'}`)
      }

      await supabase.storage.from(env.supabaseBucket).remove([testPath])
      details.writeDownloadSignedUrlOk = true
    }

    return { ok: true, service: 'supabase-storage', ...details }
  } catch (error) {
    return { ok: false, service: 'supabase-storage', error: error.message }
  }
}
