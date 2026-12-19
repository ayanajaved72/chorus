import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

const COOLDOWN_MIN = 30 // can't re-ping the same chore for 30 min
const STATE_LABEL = { sent: 'waiting', on_it: 'on it', later: 'in an hour' }

function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`
}

export default function Chores({ member }) {
  const [chores, setChores] = useState([])
  const [pings, setPings] = useState([]) // open pings (not done yet)
  const [names, setNames] = useState({})
  const [message, setMessage] = useState('')
  const [, setTick] = useState(0)
  const h = member.household_id

  async function load() {
    const [c, p, m] = await Promise.all([
      supabase.rpc('chore_owners', { h }),
      supabase.from('pings')
        .select('id, chore_id, from_member, to_member, state, created_at')
        .eq('household_id', h).neq('state', 'done')
        .order('created_at', { ascending: false }),
      supabase.from('members').select('id, display_name').eq('household_id', h),
    ])
    setChores(c.data ?? [])
    setPings(p.data ?? [])
    setNames(Object.fromEntries((m.data ?? []).map((x) => [x.id, x.display_name])))
  }

  useEffect(() => {
    load()
    const channel = supabase
      .channel('pings-' + h)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'pings', filter: `household_id=eq.${h}` },
        load)
      .subscribe()
    const timer = setInterval(() => setTick((t) => t + 1), 60000) // keeps "x min ago" fresh
    return () => { supabase.removeChannel(channel); clearInterval(timer) }
  }, [h])

  function flash(text) {
    setMessage(text)
    setTimeout(() => setMessage(''), 2500)
  }

  async function ping(chore) {
    const { error } = await supabase.from('pings').insert({
      household_id: h,
      chore_id: chore.chore_id,
      from_member: member.id,
      to_member: chore.owner_member_id,
    })
    flash(error ? "ping didn't send, try again" : `pinged ${chore.owner_name} ✓`)
  }

  async function respond(choreId, state) {
    const { error } = await supabase.from('pings')
      .update({ state, responded_at: new Date().toISOString() })
      .eq('chore_id', choreId).neq('state', 'done')
    if (error) flash("didn't save, try again")
    else if (state === 'done') flash('marked done ✓')
  }

  const nameOf = (id) => (id === member.id ? 'you' : names[id] ?? 'someone')

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h3>this week's chores</h3>
        <span style={{ fontSize: 13, opacity: 0.7 }}>rotates sun night</span>
      </div>
      {message && <p style={{ color: '#2F9E6B' }}>{message}</p>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {chores.map((c) => {
          const mine = c.owner_member_id === member.id
          const latest = pings.find((p) => p.chore_id === c.chore_id)
          const coolingDown = latest && Date.now() - new Date(latest.created_at) < COOLDOWN_MIN * 60000

          return (
            <div key={c.chore_id} style={{ border: '1px solid #444', borderRadius: 14, padding: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{c.chore_name}</div>
                  <div style={{ fontSize: 13, opacity: 0.7 }}>{mine ? 'you this week' : c.owner_name}</div>
                </div>
                {!mine && (
                  <button onClick={() => ping(c)} disabled={coolingDown}>
                    {coolingDown ? 'pinged' : 'ping'}
                  </button>
                )}
              </div>

              {latest && (
                <div style={{ marginTop: 8, fontSize: 13, color: '#E8955F' }}>
                  {mine
                    ? `${nameOf(latest.from_member)} pinged you ${timeAgo(latest.created_at)}`
                    : `pinged ${timeAgo(latest.created_at)} by ${nameOf(latest.from_member)} · ${STATE_LABEL[latest.state]}`}
                </div>
              )}

              {mine && latest && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <button onClick={() => respond(c.chore_id, 'on_it')} disabled={latest.state === 'on_it'}>on it</button>
                  <button onClick={() => respond(c.chore_id, 'later')} disabled={latest.state === 'later'}>in an hour</button>
                  <button onClick={() => respond(c.chore_id, 'done')}>done</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}