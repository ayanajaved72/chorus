import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Icon from './Icons'
import Avatar from './Avatar'
import { useHouse } from './house'
import { DAYS, hourLabel } from './rotation'

const ZONES = [
  ['America/New_York', 'eastern time'],
  ['America/Chicago', 'central time'],
  ['America/Denver', 'mountain time'],
  ['America/Los_Angeles', 'pacific time'],
]

const EVERY = [
  { id: 'day', label: 'every day' },
  { id: 'week', label: 'every week' },
  { id: '2weeks', label: 'every 2 weeks' },
]

export default function RotationSettings({ member }) {
  const h = member.household_id
  const { byId } = useHouse()
  const [members, setMembers] = useState([])
  const [saved, setSaved] = useState(null) // schedule as it is in the database
  const [every, setEvery] = useState('week')
  const [dow, setDow] = useState(0)
  const [hour, setHour] = useState(21)
  const [tz, setTz] = useState('America/Chicago')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function load() {
    const [m, hh] = await Promise.all([
      supabase.from('members').select('id, display_name, rotation_position, away')
        .eq('household_id', h).order('rotation_position'),
      supabase.from('households').select('rotation_every, rotation_dow, rotation_hour, timezone').eq('id', h).single(),
    ])
    setMembers(m.data ?? [])
    if (hh.data) setSaved(hh.data)
  }

  // when the saved schedule changes, reset the form to it
  useEffect(() => {
    if (!saved) return
    setEvery(saved.rotation_every)
    setDow(saved.rotation_dow)
    setHour(saved.rotation_hour)
    setTz(saved.timezone)
  }, [saved])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('rotation-' + h)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: `household_id=eq.${h}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'households', filter: `id=eq.${h}` }, load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [h])

  function flash(text) {
    setMessage(text)
    setTimeout(() => setMessage(''), 2500)
  }

  const changed = saved && (every !== saved.rotation_every || dow !== saved.rotation_dow || hour !== saved.rotation_hour
    || tz !== saved.timezone)

  async function saveSchedule() {
    setBusy(true)
    const { error } = await supabase.rpc('update_rotation', { h, every, dow, hr: hour, tz })
    setBusy(false)
    if (error) return flash("didn't save, try again")
    flash('schedule updated ✓')
    load()
  }

  async function move(index, dir) {
    const next = [...members]
    const [m] = next.splice(index, 1)
    next.splice(index + dir, 0, m)
    setMembers(next) // show it right away
    const { error } = await supabase.rpc('set_rotation_order', { h, ids: next.map((x) => x.id) })
    if (error) { flash("didn't save, try again"); load() }
  }

  async function toggleAway(m) {
    setMembers(members.map((x) => (x.id === m.id ? { ...x, away: !m.away } : x)))
    const { error } = await supabase.rpc('set_away', { target: m.id, is_away: !m.away })
    if (error) { flash("didn't save, try again"); load() }
    else flash(!m.away ? `${m.id === member.id ? 'you’re' : m.display_name + ' is'} skipped for now` : `${m.id === member.id ? 'you’re' : m.display_name + ' is'} back in the rotation`)
  }

  if (!saved) return null

  return (
    <section>
      <div className="section-head" style={{ marginTop: 8 }}><h2>chore schedule</h2></div>
      <div className="card stack-lg">
        <div className="field">
          rotate
          <div className="grid-3">
            {EVERY.map((e) => (
              <button key={e.id} className={`pill ${every === e.id ? 'active' : ''}`} style={{ borderRadius: 12, padding: 0, fontSize: 13 }}
                onClick={() => setEvery(e.id)} aria-pressed={every === e.id}>{e.label}</button>
            ))}
          </div>
        </div>

        {every !== 'day' && (
          <div className="field">
            on
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
              {DAYS.map((d, i) => (
                <button key={d} className={`pill ${dow === i ? 'active' : ''}`}
                  style={{ borderRadius: 10, padding: 0, height: 40, fontSize: 12 }}
                  onClick={() => setDow(i)} aria-pressed={dow === i} aria-label={d}>{d.slice(0, 2)}</button>
              ))}
            </div>
          </div>
        )}

        <div className="field">
          at
          <div className="grid-2">
            <select className="input" value={hour} onChange={(e) => setHour(Number(e.target.value))} aria-label="time">
              {Array.from({ length: 24 }, (_, i) => (
                <option key={i} value={i}>{hourLabel(i)}</option>
              ))}
            </select>
            <select className="input" value={tz} onChange={(e) => setTz(e.target.value)} aria-label="time zone">
              {(ZONES.some(([z]) => z === tz) ? ZONES : [...ZONES, [tz, tz.replace(/_/g, ' ')]]).map(([z, label]) => (
                <option key={z} value={z}>{label}</option>
              ))}
            </select>
          </div>
          <span className="tiny hint">use the time zone where your apartment is (purdue is eastern)</span>
        </div>

        {changed && (
          <div className="stack">
            <span className="tiny muted">saving re-deals the current chores and clears any cover requests.</span>
            <button className="btn btn-dark btn-square" onClick={saveSchedule} disabled={busy}>save schedule</button>
          </div>
        )}
      </div>

      <div className="section-head"><h2>rotation order</h2></div>
      <p className="small muted" style={{ margin: '-4px 0 10px' }}>chores pass down this list each rotation. anyone marked away gets skipped.</p>
      <div className="stack">
        {members.map((m, i) => (
          <div key={m.id} className="card row" style={{ padding: '10px 12px', opacity: m.away ? 0.75 : 1 }}>
            <span className="small muted" style={{ width: 12, textAlign: 'center' }}>{i + 1}</span>
            <Avatar person={byId[m.id] ?? m} size={30} />
            <span className="grow bold" style={{ fontSize: 15 }}>
              {m.display_name}{m.id === member.id ? ' (you)' : ''}
              {m.away && <span className="tiny muted" style={{ fontWeight: 400 }}> · away</span>}
            </span>
            <label className="row tiny muted" style={{ gap: 6 }}>
              away
              <span className="switch">
                <input type="checkbox" checked={m.away} onChange={() => toggleAway(m)} aria-label={`${m.display_name} away`} />
                <span />
              </span>
            </label>
            <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => move(i, -1)} disabled={i === 0}
              aria-label={`move ${m.display_name} up`}><Icon name="up" size={18} /></button>
            <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => move(i, 1)} disabled={i === members.length - 1}
              aria-label={`move ${m.display_name} down`}><Icon name="down" size={18} /></button>
          </div>
        ))}
      </div>

      {message && <div className="toast" role="status">{message}</div>}
    </section>
  )
}
