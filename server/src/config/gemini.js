import { GoogleGenAI } from '@google/genai'
import { env } from './env.js'

let cachedAi = null

export function getGeminiClient() {
  if (!env.geminiApiKey || env.geminiApiKey.startsWith('your_')) {
    throw new Error('Missing valid GEMINI_API_KEY in server/.env')
  }

  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: { timeout: 25000 },
    })
  }
  return cachedAi
}

function isRetryableGeminiError(error) {
  const status = error?.status || error?.statusCode || error?.cause?.statusCode
  if (status === 404 || status === 429 || status === 500 || status === 503) {
    return true
  }
  const name = String(error?.name || '')
  const msg = String(error?.message || '').toLowerCase()
  return (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('high demand')
  )
}

const FAST_FAILOVER_REQUEST_OPTIONS = {
  retries: { strategy: 'none' },
  timeout_ms: 25000,
}

export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
]

export async function createGeminiInteraction(params) {
  const ai = getGeminiClient()
  const primaryModel = params.model || env.geminiModel

  // Stateful follow-up turns must stay on the same model/interaction chain
  if (params.previous_interaction_id) {
    try {
      return await ai.interactions.create(
        { ...params, model: primaryModel },
        FAST_FAILOVER_REQUEST_OPTIONS
      )
    } catch (error) {
      const wrapped = new Error(`Gemini follow-up failed (${primaryModel}): ${error.message}`, {
        cause: error,
      })
      wrapped.status = 503
      throw wrapped
    }
  }

  const candidateModels = Array.from(new Set([primaryModel, ...GEMINI_FALLBACK_MODELS]))

  let lastError = null
  for (const model of candidateModels) {
    try {
      const interaction = await ai.interactions.create(
        { ...params, model },
        FAST_FAILOVER_REQUEST_OPTIONS
      )
      if (!interaction.model) {
        interaction.model = model
      }
      return interaction
    } catch (error) {
      lastError = error
      if (!isRetryableGeminiError(error)) {
        const status = error?.status || error?.statusCode
        if (status === 401 || status === 403) {
          const authErr = new Error(`Gemini API authentication failed: ${error.message}`, {
            cause: error,
          })
          authErr.status = 502
          throw authErr
        }
        throw error
      }
    }
  }

  const exhaustedErr = new Error(
    `All Gemini models are temporarily busy or rate-limited: ${lastError?.message || 'Unknown error'}`,
    { cause: lastError }
  )
  exhaustedErr.status = 503
  throw exhaustedErr
}

export async function checkGeminiConnection() {
  try {
    const interaction = await createGeminiInteraction({
      model: env.geminiModel,
      input: 'Reply with exactly: OK',
      store: false,
    })

    const reply = (interaction.output_text || '').trim()
    return {
      ok: Boolean(reply),
      service: 'gemini-api',
      model: interaction.model || env.geminiModel,
      replySample: reply.slice(0, 40),
    }
  } catch (error) {
    return {
      ok: false,
      service: 'gemini-api',
      model: env.geminiModel,
      error: error.message,
    }
  }
}
