import { useCallback, useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8080'

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')
  const [mode, setMode] = useState('login')
  const [authForm, setAuthForm] = useState({ username: '', email: '', password: '' })
  const [createForm, setCreateForm] = useState({ original_url: '', custom_slug: '' })
  const [urls, setUrls] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadUrls = useCallback(async (tok) => {
    setLoading(true)
    setError('')
    try {
      setUrls(await api('/api/urls', { token: tok }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (token) loadUrls(token)
  }, [token, loadUrls])

  async function handleAuth(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const path = mode === 'register' ? '/api/register' : '/api/login'
      const body = mode === 'register' ? authForm : { email: authForm.email, password: authForm.password }
      const data = await api(path, { method: 'POST', body })
      localStorage.setItem('token', data.token)
      setToken(data.token)
      setMessage(mode === 'register' ? 'Account created. You are signed in.' : 'Signed in.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleCreate(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await api('/api/urls', { method: 'POST', token, body: createForm })
      setCreateForm({ original_url: '', custom_slug: '' })
      setMessage('Short link created.')
      await loadUrls(token)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id) {
    setError('')
    try {
      await api(`/api/urls/${id}`, { method: 'DELETE', token })
      await loadUrls(token)
    } catch (err) {
      setError(err.message)
    }
  }

  function logout() {
    localStorage.removeItem('token')
    setToken('')
    setUrls([])
    setMessage('')
    setError('')
  }

  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: '2rem 1rem', fontFamily: 'system-ui, sans-serif' }}>
      <h1>URL Shortener</h1>
      <p>Short links with click analytics. Sign in, create a short link, watch its click count grow.</p>

      {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
      {message && <p role="status" style={{ color: '#15803d' }}>{message}</p>}

      {!token ? (
        <section aria-labelledby="auth-title">
          <h2 id="auth-title">{mode === 'register' ? 'Create account' : 'Sign in'}</h2>
          <div role="group" aria-label="Authentication mode" style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <button type="button" onClick={() => setMode('login')} aria-pressed={mode === 'login'}>Sign in</button>
            <button type="button" onClick={() => setMode('register')} aria-pressed={mode === 'register'}>Register</button>
          </div>
          <form onSubmit={handleAuth} style={{ display: 'grid', gap: '0.75rem', maxWidth: 360 }}>
            {mode === 'register' && (
              <div>
                <label htmlFor="username">Username</label>
                <input id="username" required minLength={3} value={authForm.username} onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })} style={{ display: 'block', width: '100%' }} />
              </div>
            )}
            <div>
              <label htmlFor="email">Email</label>
              <input id="email" type="email" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} style={{ display: 'block', width: '100%' }} />
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <input id="password" type="password" required minLength={mode === 'register' ? 6 : undefined} value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} style={{ display: 'block', width: '100%' }} />
            </div>
            <button type="submit" disabled={busy}>{busy ? 'Working...' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
          </form>
        </section>
      ) : (
        <section aria-labelledby="links-title">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 id="links-title">Your short links</h2>
            <button type="button" onClick={logout}>Sign out</button>
          </div>

          <form onSubmit={handleCreate} style={{ display: 'grid', gap: '0.75rem', maxWidth: 480, marginBottom: '1.5rem' }}>
            <div>
              <label htmlFor="original-url">Destination URL</label>
              <input id="original-url" type="url" required placeholder="https://example.com/a/very/long/path" value={createForm.original_url} onChange={(e) => setCreateForm({ ...createForm, original_url: e.target.value })} style={{ display: 'block', width: '100%' }} />
            </div>
            <div>
              <label htmlFor="custom-slug">Custom slug (optional)</label>
              <input id="custom-slug" placeholder="promo-2026" pattern="[A-Za-z0-9_-]+" value={createForm.custom_slug} onChange={(e) => setCreateForm({ ...createForm, custom_slug: e.target.value })} style={{ display: 'block', width: '100%' }} />
            </div>
            <button type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create short link'}</button>
          </form>

          {loading && <p>Loading your links...</p>}
          {!loading && urls.length === 0 && <p>No short links yet. Create your first one above.</p>}
          {urls.length > 0 && (
            <ul style={{ display: 'grid', gap: '0.75rem', padding: 0, listStyle: 'none' }}>
              {urls.map((u) => (
                <li key={u.id} style={{ border: '1px solid #d4d4d8', borderRadius: 8, padding: '0.75rem 1rem' }}>
                  <a href={u.short_url} target="_blank" rel="noreferrer">{u.short_url}</a>{' '}
                  <span>({u.click_count} clicks)</span>
                  <div style={{ color: '#52525b', fontSize: '0.875rem', wordBreak: 'break-all' }}>{u.original_url}</div>
                  <button type="button" onClick={() => handleDelete(u.id)} aria-label={`Delete ${u.short_url}`}>Delete</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
