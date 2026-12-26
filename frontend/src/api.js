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

export async function fetchOAuthUrl(appId = '', redirectUri = '') {
  const params = new URLSearchParams()
  if (appId.trim()) params.set('app_id', appId.trim())
  if (redirectUri.trim()) params.set('redirect_uri', redirectUri.trim())
  const query = params.toString()
  const res = await fetch(`${API_BASE_URL}/api/oauth/url${query ? `?${query}` : ''}`)
  return handleResponse(res)
}

export async function completeOAuthCallback({ code, appId = '', appSecret = '', redirectUri = '' }) {
  const body = { code }
  if (appId.trim()) body.app_id = appId.trim()
  if (appSecret.trim()) body.app_secret = appSecret.trim()
  if (redirectUri.trim()) body.redirect_uri = redirectUri.trim()

  const res = await fetch(`${API_BASE_URL}/api/oauth/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return handleResponse(res)
}

export async function refreshSession(igUserId = '', longLivedToken = '', tokenExpiresAt = '') {
  const body = {}
  if (igUserId) body.ig_user_id = String(igUserId)
  if (longLivedToken) body.long_lived_token = String(longLivedToken)
  if (tokenExpiresAt) body.token_expires_at = String(tokenExpiresAt)

  const res = await fetch(`${API_BASE_URL}/api/session/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return handleResponse(res)
}

export async function simulateAndOptimize(payload) {
  const res = await fetch(`${API_BASE_URL}/api/simulate-and-optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return handleResponse(res)
}
