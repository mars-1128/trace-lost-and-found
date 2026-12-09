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
      maxRetries: 1,
      httpOptions: { timeout: 30000 },
    })
  }
  return cachedAi
}

function isRetryableGeminiError(error) {
  const status = error?.status || error?.statusCode || error?.cause?.statusCode
  return status === 429 || status === 503 || status === 500
}

export async function createGeminiInteraction(params) {
  const ai = getGeminiClient()
  const primaryModel = params.model || env.geminiModel

  // Stateful follow-up turns must stay on the same model/interaction chain
  if (params.previous_interaction_id) {
    return ai.interactions.create({ ...params, model: primaryModel })
  }

  const candidateModels = Array.from(
    new Set([primaryModel, 'gemini-3.5-flash-lite', 'gemini-4-argon'])
  )

  let lastError = null
  for (const model of candidateModels) {
    try {
      const interaction = await ai.interactions.create({ ...params, model })
      return interaction
    } catch (error) {
      lastError = error
      if (!isRetryableGeminiError(error)) {
        throw error
      }
    }
  }

  throw lastError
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
