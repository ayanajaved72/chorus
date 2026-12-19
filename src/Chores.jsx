import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Icon, { choreIcon } from './Icons'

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
    else flash(state === 'done' ? 'marked done ✓' : state === 'on_it' ? 'told them you\u2019re on it ✓' : 'told them in an hour ✓')
  }

  const nameOf = (id) => (id === member.id ? 'you' : names[id] ?? 'someone')

  // your chore first
  const ordered = [...chores.filter((c) => c.owner_member_id === member.id), ...chores.filter((c) => c.owner_member_id !== member.id)]

  return (
    <section>
      <div className="section-head">
        <h2>this week's chores</h2>
        <span className="small muted">rotates sun night</span>
      </div>

      <div className="stack">
        {ordered.map((c) => {
          const mine = c.owner_member_id === member.id
          const latest = pings.find((p) => p.chore_id === c.chore_id)
          const coolingDown = latest && Date.now() - new Date(latest.created_at) < COOLDOWN_MIN * 60000

          return (
            <div key={c.chore_id} className="card" style={mine && latest ? { borderColor: '#F3C9AE', background: '#FFF8F3' } : undefined}>
              <div className="row">
                <span className="icon-box"><Icon name={choreIcon(c.chore_name)} /></span>
                <div className="grow">
                  <div className="bold" style={{ fontSize: 15 }}>{c.chore_name}</div>
                  <div className="small muted">{mine ? 'you this week' : c.owner_name}</div>
                  {latest && (
                    <span className="tag-ping">
                      {mine
                        ? `${nameOf(latest.from_member)} pinged you ${timeAgo(latest.created_at)}`
                        : `pinged ${timeAgo(latest.created_at)} · ${STATE_LABEL[latest.state]}`}
                    </span>
                  )}
                </div>
                {!mine && (
                  <button className={`btn ${coolingDown ? 'btn-soft' : ''}`} onClick={() => ping(c)} disabled={coolingDown}
                    aria-label={`ping ${c.owner_name} about ${c.chore_name}`} style={coolingDown ? { opacity: 1 } : undefined}>
                    {coolingDown ? 'pinged' : 'ping'}
                  </button>
                )}
              </div>

              {mine && latest && (
                <div className="grid-3" style={{ marginTop: 12 }}>
                  <button className={`btn btn-square ${latest.state === 'on_it' ? '' : 'btn-outline'}`}
                    onClick={() => respond(c.chore_id, 'on_it')} disabled={latest.state === 'on_it'} style={{ opacity: 1 }}>on it</button>
                  <button className={`btn btn-square ${latest.state === 'later' ? '' : 'btn-outline'}`}
                    onClick={() => respond(c.chore_id, 'later')} disabled={latest.state === 'later'} style={{ opacity: 1 }}>in an hour</button>
                  <button className="btn btn-square btn-dark" onClick={() => respond(c.chore_id, 'done')}>done</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {message && <div className="toast" role="status">{message}</div>}
    </section>
  )
}
