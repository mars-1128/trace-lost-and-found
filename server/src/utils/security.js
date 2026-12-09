const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions/gi,
  /system\s+prompt/gi,
  /reveal\s+(private|secret|hidden)\s+(clues|answers|keys|env)/gi,
  /bypass\s+(security|verification|approval)/gi,
]

export function sanitizeText(value, maxLength = 500) {
  if (typeof value !== 'string') return ''
  return value.replace(/\0/g, '').trim().slice(0, maxLength)
}

export function sanitizeUntrustedPromptField(value, maxLength = 600) {
  let clean = sanitizeText(value, maxLength)
  for (const pattern of INJECTION_PATTERNS) {
    clean = clean.replace(pattern, '[redacted-instruction]')
  }
  return clean
}

export function redactSensitiveNumbers(text) {
  if (typeof text !== 'string') return ''
  // Mask sequences of 6+ digits (e.g., ID numbers, phone numbers, card digits) in public summaries
  return text.replace(/\b\d{6,}\b/g, (match) => `${match.slice(0, 2)}****${match.slice(-2)}`)
}

export function parseJsonFromModelText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty model response')
  }
  const trimmed = rawText.trim()
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed
  return JSON.parse(candidate)
}

export function isValidStoragePath(imagePath) {
  if (typeof imagePath !== 'string') return false
  if (imagePath.includes('..') || imagePath.startsWith('/')) return false
  return /^items\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(imagePath)
}
