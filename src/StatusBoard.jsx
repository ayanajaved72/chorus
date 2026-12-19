import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const PRESETS = [
  { key: 'home', text: 'home', dot: '#2F9E6B' },
  { key: 'studying', text: 'locked in', dot: '#4F46C8' },
  { key: 'sleeping', text: 'sleeping', dot: '#8A8794' },
  { key: 'out', text: 'out', dot: '#C98A12' },
  { key: 'guests', text: 'people over', dot: '#C2477A' },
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
    if (error) {
      setMessage("didn't save, try again")
      return
    }
    setMessage(clear ? 'status cleared' : 'status updated ✓')
    setEditing(false)
    setCustom('')
    setTimeout(() => setMessage(''), 2500)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h3>who's home</h3>
        <button onClick={() => setEditing(!editing)}>{editing ? 'cancel' : 'set mine'}</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {members.map((m) => (
          <div key={m.id} style={{ border: '1px solid #444', borderRadius: 12, padding: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: currentStatus(m) ? dotColor(m.status_key) : '#555' }} />
              {m.id === member.id ? 'you' : m.display_name}
            </div>
            <div style={{ fontSize: 13, opacity: 0.75, marginTop: 4 }}>{currentStatus(m) ?? 'no status'}</div>
          </div>
        ))}
      </div>

      {message && <p style={{ color: '#2F9E6B' }}>{message}</p>}

      {editing && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {PRESETS.map((p) => (
            <button key={p.key} onClick={() => { setPicked(p.key); setCustom('') }}
              style={{ textAlign: 'left', border: picked === p.key && !custom ? '2px solid #4F46C8' : '1px solid #444' }}>
              <span style={{ color: p.dot }}>●</span> {p.text}
            </button>
          ))}
          <label>
            or write your own
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. on a call till 3" style={{ width: '100%' }} />
          </label>
          <div>
            clear it after:{' '}
            {CLEAR_OPTIONS.map((o) => (
              <button key={o} onClick={() => setClearAfter(o)} disabled={clearAfter === o}>{o}</button>
            ))}
          </div>
          <button onClick={() => save()}>update status</button>
          <button onClick={() => save(true)}>clear my status</button>
        </div>
      )}
    </div>
  )
}