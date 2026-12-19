import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// change `text` to rename a status; leave `key` alone (the database checks it)
const PRESETS = [
  { key: 'home', text: 'home', hint: 'around, come say hi', dot: '#2F9E6B' },
  { key: 'studying', text: 'locked in', hint: 'headphones on', dot: '#4F46C8' },
  { key: 'sleeping', text: 'sleeping', hint: 'no knocking', dot: '#8A8794' },
  { key: 'out', text: 'out', hint: 'not home right now', dot: '#C98A12' },
  { key: 'guests', text: 'people over', hint: 'heads up, guests in the living room', dot: '#C2477A' },
]
const CLEAR_OPTIONS = ['1h', '2h', 'tonight', 'never']

function expiryFor(option) {
  const now = new Date()
  if (option === '1h') return new Date(now.getTime() + 60 * 60 * 1000)
  if (option === '2h') return new Date(now.getTime() + 2 * 60 * 60 * 1000)
  if (option === 'tonight') { const t = new Date(now); t.setHours(23, 59, 0, 0); return t }
  return null // never
}

function currentStatus(m) {
  if (!m.status_text) return null
  if (m.status_expires_at && new Date(m.status_expires_at) < new Date()) return null
  return m.status_text
}

function dotColor(key) {
  return PRESETS.find((p) => p.key === key)?.dot ?? '#8A8794'
}

export default function StatusBoard({ member }) {
  const [members, setMembers] = useState([])
  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState('home')
  const [custom, setCustom] = useState('')
  const [clearAfter, setClearAfter] = useState('2h')
  const [message, setMessage] = useState('')
  const householdId = member.household_id

  async function load() {
    const { data } = await supabase
      .from('members')
      .select('id, display_name, status_key, status_text, status_expires_at')
      .eq('household_id', householdId)
      .order('rotation_position')
    setMembers(data ?? [])
  }

  useEffect(() => {
    load()
    // live updates: reload whenever anyone in the apartment changes their row
    const channel = supabase
      .channel('members-' + householdId)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'members', filter: `household_id=eq.${householdId}` },
        load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [householdId])

  function flash(text) {
    setMessage(text)
    setTimeout(() => setMessage(''), 2500)
  }

  async function save(clear = false) {
    const usingCustom = custom.trim() !== ''
    const update = clear
      ? { status_key: null, status_text: null, status_expires_at: null }
      : {
          status_key: usingCustom ? 'custom' : picked,
          status_text: usingCustom ? custom.trim() : PRESETS.find((p) => p.key === picked).text,
          status_expires_at: expiryFor(clearAfter),
        }
    const { error } = await supabase.from('members').update(update).eq('id', member.id)
    if (error) return flash("didn't save, try again")
    flash(clear ? 'status cleared' : 'status updated ✓')
    setEditing(false)
    setCustom('')
  }

  // you first, then everyone else
  const ordered = [...members.filter((m) => m.id === member.id), ...members.filter((m) => m.id !== member.id)]

  return (
    <section>
      <div className="section-head" style={{ marginTop: 8 }}>
        <h2>who's home</h2>
        <button className="link-btn" onClick={() => {
          // start from your current status when opening
          const mine = members.find((m) => m.id === member.id)
          if (!editing && mine && PRESETS.some((p) => p.key === mine.status_key)) setPicked(mine.status_key)
          setEditing(!editing)
        }}>{editing ? 'cancel' : 'set mine'}</button>
      </div>

      <div className="grid-3">
        {ordered.map((m) => {
          const s = currentStatus(m)
          return (
            <div key={m.id} className="status-card">
              <div className="name">
                <span className="dot" style={{ background: s ? dotColor(m.status_key) : '#C9C6BE' }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.id === member.id ? 'you' : m.display_name}</span>
              </div>
              <div className="text">{s ?? 'no status'}</div>
            </div>
          )
        })}
      </div>

      {editing && (
        <div className="stack" style={{ marginTop: 12 }}>
          {PRESETS.map((p) => {
            const selected = picked === p.key && !custom
            return (
              <button key={p.key} className={`option ${selected ? 'selected' : ''}`}
                onClick={() => { setPicked(p.key); setCustom('') }} aria-pressed={selected}>
                <span className="dot" style={{ background: p.dot, width: 10, height: 10, borderRadius: 5 }} />
                <span className="grow">
                  <span className="bold" style={{ display: 'block', fontSize: 15 }}>{p.text}</span>
                  <span className="tiny muted">{p.hint}</span>
                </span>
              </button>
            )
          })}

          <label className="field" style={{ marginTop: 8 }}>
            or write your own
            <input className="input" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. on a call till 3" />
          </label>

          <div className="field" style={{ marginTop: 8 }}>
            clear it after
            <div className="grid-4">
              {CLEAR_OPTIONS.map((o) => (
                <button key={o} className={`pill ${clearAfter === o ? 'active' : ''}`} style={{ borderRadius: 12, padding: 0, fontSize: 13 }}
                  onClick={() => setClearAfter(o)} aria-pressed={clearAfter === o}>{o}</button>
              ))}
            </div>
          </div>

          <button className="btn btn-dark btn-block" style={{ marginTop: 8 }} onClick={() => save()}>update status</button>
          <button className="link-btn" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={() => save(true)}>clear my status</button>
        </div>
      )}

      {message && <div className="toast" role="status">{message}</div>}
    </section>
  )
}
