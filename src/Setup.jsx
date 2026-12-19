import { useState } from 'react'
import { supabase } from './supabaseClient'
import Icon from './Icons'

const DEFAULT_CHORES = [
  { name: 'Trash', icon: 'trash', rotation_offset: 0 },
  { name: 'Dishes', icon: 'dishes', rotation_offset: 1 },
  { name: 'Counters + floors', icon: 'floors', rotation_offset: 2 },
]

// lets people type "k7q4pm" or "K7Q 4PM" and still match "K7Q-4PM"
function cleanCode(raw) {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return c.length === 6 ? `${c.slice(0, 3)}-${c.slice(3)}` : raw.toUpperCase().trim()
}

const MODES = [
  { id: 'create', title: 'start a new apartment', sub: 'set it up and invite your roommates', icon: 'newHome' },
  { id: 'join', title: 'join with a code', sub: 'a roommate already set it up', icon: 'join' },
]

export default function Setup({ onDone }) {
  const [mode, setMode] = useState('create') // 'create' or 'join'
  const [name, setName] = useState('')
  const [aptName, setAptName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'create') {
        const { data: inviteCode, error } = await supabase.rpc('create_household', {
          apt_name: aptName,
          my_name: name,
        })
        if (error) throw error

        // find the new apartment and add the 3 chores
        const { data: hh, error: hhErr } = await supabase
          .from('households').select('id').eq('invite_code', inviteCode).single()
        if (hhErr) throw hhErr

        const { error: choreErr } = await supabase
          .from('chores').insert(DEFAULT_CHORES.map((c) => ({ ...c, household_id: hh.id })))
        if (choreErr) throw choreErr
      } else {
        const { error } = await supabase.rpc('join_household', { code: cleanCode(code), my_name: name })
        if (error) throw error
      }
      onDone()
    } catch (err) {
      setError(err.message.includes('invalid invite code') ? "that code didn't work, double-check it" : err.message)
      setLoading(false)
    }
  }

  return (
    <form className="page-center" onSubmit={handleSubmit}>
      <div className="stack" style={{ gap: 6 }}>
        <h1>nice to meet you</h1>
        <p className="muted" style={{ margin: 0, fontSize: 15 }}>is your apartment already on chorus?</p>
      </div>

      <div className="stack" style={{ margin: '24px 0' }}>
        {MODES.map((m) => (
          <button type="button" key={m.id} className={`option ${mode === m.id ? 'selected' : ''}`}
            onClick={() => { setMode(m.id); setError('') }} aria-pressed={mode === m.id}>
            <span className="icon-box"><Icon name={m.icon} /></span>
            <span className="grow">
              <span className="bold" style={{ display: 'block', fontSize: 16 }}>{m.title}</span>
              <span className="small muted">{m.sub}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="stack-lg">
        <label className="field">
          your name
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="given-name" />
        </label>

        {mode === 'create' ? (
          <label className="field">
            name your place
            <input className="input" value={aptName} onChange={(e) => setAptName(e.target.value)} placeholder="e.g. the apartment" required />
            <span className="small hint">you'll get a code to send your roommates next</span>
          </label>
        ) : (
          <label className="field">
            invite code
            <input className="input input-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="K7Q-4PM" required autoCapitalize="characters" autoComplete="off" />
            <span className="small hint">ask whoever set up the apartment</span>
          </label>
        )}

        {error && <p className="error">{error}</p>}
      </div>

      <div className="spacer" style={{ minHeight: 24 }} />
      <button type="submit" className="btn btn-dark btn-block" disabled={loading}>
        {loading ? '...' : mode === 'create' ? 'create & get invite code' : 'join apartment'}
      </button>
    </form>
  )
}
