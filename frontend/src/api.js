const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://instapulse-ai.onrender.com'
).replace(/\/+$/, '')

function extractErrorMessage(data, fallback) {
  const detail = data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0]
    if (typeof first === 'string') return first
    if (first && typeof first.msg === 'string') return first.msg
  }
  if (detail && typeof detail === 'object' && typeof detail.message === 'string') {
    return detail.message
  }
  if (typeof data?.message === 'string' && data.message.trim()) return data.message
  return fallback
}

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = extractErrorMessage(data, `Request failed with status ${res.status}`)
    const err = new Error(msg)
    err.status = res.status
    throw err
  }
  return data
}

export const WAKING_SERVER_MESSAGE = 'Waking up AI studio server, please wait ~30 seconds...'
const CACHE_PREFIX = 'instapulse_session_cache_v1_'
export const CLIENT_CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes auto-refresh window

/**
 * Store ONLY non-sensitive display data per Instagram account ID.
 * Never stores access tokens inside the UI cache blob.
 */
export function writeCachedSession(data) {
  const igUserId = data?.profile?.ig_user_id
  if (!igUserId) return
  try {
    const safePayload = {
      ig_user_id: String(igUserId),
      cached_at: Date.now(),
      profile: data.profile,
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      analytics: data.analytics,
      model_info: data.model_info || null,
    }
    localStorage.setItem(`${CACHE_PREFIX}${igUserId}`, JSON.stringify(safePayload))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readCachedSession(igUserId) {
  if (!igUserId) return null
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${igUserId}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || String(parsed.ig_user_id) !== String(igUserId)) return null
    if (!parsed.profile || !parsed.analytics) return null
    if (String(parsed.profile.ig_user_id) !== String(igUserId)) return null
    return {
      profile: parsed.profile,
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      analytics: parsed.analytics,
      model_info: parsed.model_info || null,
      cached_at: Number(parsed.cached_at || 0),
    }
  } catch {
    return null
  }
}

export function clearCachedSession(igUserId) {
  try {
    if (igUserId) {
      localStorage.removeItem(`${CACHE_PREFIX}${igUserId}`)
    }
    // Remove any orphaned account cache entries
    const toRemove = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(CACHE_PREFIX)) toRemove.push(k)
    }
    toRemove.forEach((k) => localStorage.removeItem(k))
  } catch {
    // Ignore storage errors
  }
}

async function fetchWithRetry(
  url,
  options = {},
  { retries = 2, timeoutMs = 25000, onStatus } = {}
) {
  let lastErr = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(url, { ...options, signal: controller.signal })
      clearTimeout(timer)
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
        if (typeof onStatus === 'function') onStatus(WAKING_SERVER_MESSAGE)
        await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)))
        continue
      }
      return res
    } catch (err) {
      clearTimeout(timer)
      lastErr = err
      if (attempt < retries) {
        if (typeof onStatus === 'function') onStatus(WAKING_SERVER_MESSAGE)
        await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)))
        continue
      }
    }
  }
  const friendly = new Error(WAKING_SERVER_MESSAGE)
  friendly.cause = lastErr
  throw friendly
}

export async function warmUpBackend() {
  try {
    await fetch(`${API_BASE_URL}/api/health`, { method: 'GET', mode: 'cors' })
  } catch {
    // Silent wake-up ping
  }
}

export async function fetchOAuthUrl(appId = '', redirectUri = '', { onStatus } = {}) {
  const params = new URLSearchParams()
  if (appId.trim()) params.set('app_id', appId.trim())
  if (redirectUri.trim()) params.set('redirect_uri', redirectUri.trim())
  const query = params.toString()
  const res = await fetchWithRetry(
    `${API_BASE_URL}/api/oauth/url${query ? `?${query}` : ''}`,
    {},
    { retries: 2, timeoutMs: 25000, onStatus }
  )
  return handleResponse(res)
}

export async function completeOAuthCallback(
  { code, appId = '', appSecret = '', redirectUri = '' },
  { onStatus } = {}
) {
  const body = { code }
  if (appId.trim()) body.app_id = appId.trim()
  if (appSecret.trim()) body.app_secret = appSecret.trim()
  if (redirectUri.trim()) body.redirect_uri = redirectUri.trim()

  const res = await fetchWithRetry(
    `${API_BASE_URL}/api/oauth/callback`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { retries: 1, timeoutMs: 45000, onStatus }
  )
  return handleResponse(res)
}

export async function refreshSession(
  igUserId = '',
  longLivedToken = '',
  tokenExpiresAt = '',
  { onStatus, forceRefresh = false } = {}
) {
  const body = { force_refresh: Boolean(forceRefresh) }
  if (igUserId) body.ig_user_id = String(igUserId)
  if (longLivedToken) body.long_lived_token = String(longLivedToken)
  if (tokenExpiresAt) body.token_expires_at = String(tokenExpiresAt)

  const res = await fetchWithRetry(
    `${API_BASE_URL}/api/session/refresh`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    { retries: 1, timeoutMs: 45000, onStatus }
  )
  return handleResponse(res)
}

export async function simulateAndOptimize(payload, { onStatus } = {}) {
  const res = await fetchWithRetry(
    `${API_BASE_URL}/api/simulate-and-optimize`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    { retries: 1, timeoutMs: 55000, onStatus }
  )
  return handleResponse(res)
}
