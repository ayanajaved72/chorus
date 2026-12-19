import { useState } from 'react'
import { supabase } from './supabaseClient'

export default function Auth() {
  const [mode, setMode] = useState('signup') // 'signup' or 'login'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } =
      mode === 'signup'
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  return (
    <div className="page-center">
      <div className="stack-lg" style={{ marginBottom: 32 }}>
        <div className="row" style={{ gap: 0 }}>
          {[['A', '#4F46C8', '#fff'], ['K', '#E3F3EA', '#1F6B47'], ['R', '#FDEBDF', '#A8400F']].map(([l, bg, fg], i) => (
            <span key={l} aria-hidden="true" style={{
              width: 60, height: 60, borderRadius: 30, background: bg, color: fg,
              fontFamily: "'Space Grotesk', sans-serif", fontSize: 24, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '4px solid var(--bg)', marginLeft: i ? -16 : 0,
            }}>{l}</span>
          ))}
        </div>
        <div className="stack">
          <h1 className="wordmark">chorus</h1>
          <p className="lede">chores, borrowing and who's home, for the people you live with.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="stack-lg">
        <label className="field">
          email
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="field">
          password
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn btn-dark btn-block" disabled={loading}>
          {loading ? '...' : mode === 'signup' ? 'sign up' : 'log in'}
        </button>
      </form>

      <p className="small muted" style={{ textAlign: 'center', marginTop: 18 }}>
        {mode === 'signup' ? 'already have an account? ' : 'new here? '}
        <button className="link-btn" onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError('') }}>
          {mode === 'signup' ? 'log in' : 'sign up'}
        </button>
      </p>
    </div>
  )
}
