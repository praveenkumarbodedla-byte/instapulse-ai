const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://instapulse-ai.onrender.com'
).replace(/\/+$/, '')

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed with status ${res.status}`)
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
