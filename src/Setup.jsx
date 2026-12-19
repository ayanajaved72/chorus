import { useState } from 'react'
import { supabase } from './supabaseClient'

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
    <div style={{ maxWidth: 360, margin: '60px auto', textAlign: 'left' }}>
      <h1>nice to meet you</h1>
      <p>is your apartment already on chorus?</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button onClick={() => setMode('create')} disabled={mode === 'create'}>start a new apartment</button>
        <button onClick={() => setMode('join')} disabled={mode === 'join'}>join with a code</button>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label>
          your name
          <input value={name} onChange={(e) => setName(e.target.value)} required style={{ width: '100%' }} />
        </label>

        {mode === 'create' ? (
          <label>
            name your place
            <input value={aptName} onChange={(e) => setAptName(e.target.value)} placeholder="e.g. the apartment" required style={{ width: '100%' }} />
          </label>
        ) : (
          <label>
            invite code
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="K7Q-4PM" required style={{ width: '100%', fontSize: 24, letterSpacing: 4, textAlign: 'center' }} />
          </label>
        )}

        {error && <p style={{ color: 'tomato' }}>{error}</p>}
        <button type="submit" disabled={loading}>
          {loading ? '...' : mode === 'create' ? 'create & get invite code' : 'join apartment'}
        </button>
      </form>
    </div>
  )
}