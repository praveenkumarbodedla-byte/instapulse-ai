const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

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
  const res = await fetch(`${API_BASE}/api/oauth/url${query ? `?${query}` : ''}`)
  return handleResponse(res)
}

export async function completeOAuthCallback({ code, appId = '', appSecret = '', redirectUri = '' }) {
  const body = { code }
  if (appId.trim()) body.app_id = appId.trim()
  if (appSecret.trim()) body.app_secret = appSecret.trim()
  if (redirectUri.trim()) body.redirect_uri = redirectUri.trim()

  const res = await fetch(`${API_BASE}/api/oauth/callback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return handleResponse(res)
}

export async function refreshSession(igUserId) {
  const res = await fetch(`${API_BASE}/api/session/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ig_user_id: igUserId }),
  })
  return handleResponse(res)
}

export async function simulateAndOptimize(payload) {
  const res = await fetch(`${API_BASE}/api/simulate-and-optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return handleResponse(res)
}
