import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useHouse } from './house'
import Icon, { choreIcon } from './Icons'
import Avatar from './Avatar'
import { ChoreSheet, AddChoreSheet } from './ChoreSheets'
import { rotationLabel, periodWords } from './rotation'
import { timeAgo } from './time'

const COOLDOWN_MIN = 30 // can't re-ping the same chore for 30 min
const STATE_LABEL = { sent: 'waiting', on_it: 'on it', later: 'in an hour' }

export default function Chores() {
  const { h, member, byId, nameOf } = useHouse()
  const [chores, setChores] = useState([])
  const [pings, setPings] = useState([]) // open pings (not done yet)
  const [done, setDone] = useState([]) // chores marked done this period
  const [settings, setSettings] = useState(null) // rotation schedule
  const [swaps, setSwaps] = useState([]) // this period's cover requests
  const [sheet, setSheet] = useState(null) // null | { type: 'chore', id } | { type: 'add' }
  const [message, setMessage] = useState('')
  const [, setTick] = useState(0)

  async function load() {
    const { data: per } = await supabase.rpc('current_period', { h })
    const [c, p, hh, sw, comp] = await Promise.all([
      supabase.rpc('chore_owners', { h }),
      supabase.from('pings')
        .select('id, chore_id, from_member, to_member, state, created_at')
        .eq('household_id', h).neq('state', 'done')
        .order('created_at', { ascending: false }),
      supabase.from('households').select('rotation_every, rotation_dow, rotation_hour').eq('id', h).single(),
      supabase.from('chore_swaps').select('*').eq('household_id', h).eq('period', per)
        .in('state', ['open', 'accepted']).order('created_at', { ascending: false }),
      supabase.from('chore_completions').select('id, chore_id, member_id, created_at')
        .eq('household_id', h).eq('period', per).order('created_at', { ascending: false }),
    ])
    setChores(c.data ?? [])
    setPings(p.data ?? [])
    setSettings(hh.data)
    setSwaps(sw.data ?? [])
    setDone(comp.data ?? [])
  }

  useEffect(() => {
    load()
    // live updates for anything that changes who does what
    const filter = `household_id=eq.${h}`
    const channel = supabase
      .channel('chores-' + h)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pings', filter }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chores', filter }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_swaps', filter }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_completions', filter }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_overrides' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'households', filter: `id=eq.${h}` }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'members', filter }, load)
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
    flash(error ? "didn't save, try again" : state === 'on_it' ? 'told them you\u2019re on it ✓' : 'told them in an hour ✓')
  }

  async function markDone(chore) {
    const { error } = await supabase.rpc('complete_chore', { c: chore.chore_id })
    flash(error ? "didn't save, try again" : `${chore.chore_name.toLowerCase()} done ✓ nice`)
    load()
  }

  async function cover(swap) {
    const { error } = await supabase.rpc('accept_swap', { s: swap.id })
    if (error) return flash(error.message.includes('already') ? 'someone already got this one' : "didn't save, try again")
    flash(`you're covering ${choreName(swap.chore_id)} ✓`)
    load()
  }

  async function cancelSwap(swap) {
    const { error } = await supabase.rpc('cancel_swap', { s: swap.id })
    flash(error ? "didn't save, try again" : 'request cancelled')
    load()
  }

  const words = periodWords(settings?.rotation_every)
  const choreName = (id) => (chores.find((c) => c.chore_id === id)?.chore_name ?? 'a chore').toLowerCase()

  // your chores first
  const ordered = [...chores.filter((c) => c.owner_member_id === member.id), ...chores.filter((c) => c.owner_member_id !== member.id)]
  const openSwaps = swaps.filter((s) => s.state === 'open' && chores.some((c) => c.chore_id === s.chore_id))
  const myAccepted = swaps.filter((s) => s.state === 'accepted' && (s.requester === member.id || s.accepter === member.id))

  // a short note for chores someone is covering
  function coverInfo(chore) {
    const s = swaps.find((x) => x.state === 'accepted' && x.chore_id === chore.chore_id)
    if (!s || !chore.swapped) return null
    return s.accepter === member.id ? `you're covering for ${nameOf(s.requester)}` : `${nameOf(s.accepter)} covering for ${nameOf(s.requester)}`
  }

  const openChore = sheet?.type === 'chore' ? chores.find((c) => c.chore_id === sheet.id) : null

  return (
    <section>
      <div className="section-head">
        <h2>{settings?.rotation_every === 'day' ? "today's chores" : "this week's chores"}</h2>
        <span className="small muted">{rotationLabel(settings)}</span>
      </div>

      {/* cover requests */}
      {(openSwaps.length > 0 || myAccepted.length > 0) && (
        <div className="stack" style={{ marginBottom: 10 }}>
          {openSwaps.map((s) => s.requester === member.id ? (
            <div key={s.id} className="card-swap row">
              <span className="grow small">waiting for someone to cover your <b>{choreName(s.chore_id)}</b></span>
              <button className="btn btn-outline" style={{ height: 38 }} onClick={() => cancelSwap(s)}>cancel</button>
            </div>
          ) : (
            <div key={s.id} className="card-swap stack">
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <Avatar person={byId[s.requester]} size={40} />
                <div className="grow">
                  <div className="bold">{nameOf(s.requester)} needs someone to cover {choreName(s.chore_id)} {words.now}</div>
                  <div className="small muted">they’ll do your chore {words.next} in return</div>
                </div>
              </div>
              <button className="btn btn-square" onClick={() => cover(s)}>i’ll cover it</button>
            </div>
          ))}
          {myAccepted.map((s) => (
            <div key={s.id} className="card-swap small">
              {s.requester === member.id
                ? <>✓ <b>{nameOf(s.accepter)}</b> is covering your {choreName(s.chore_id)} {words.now}. you’re doing their chore {words.next}.</>
                : <>✓ you’re covering <b>{nameOf(s.requester)}</b>’s {choreName(s.chore_id)} {words.now}. they’re doing your chore {words.next}.</>}
            </div>
          ))}
        </div>
      )}

      <div className="stack">
        {ordered.map((c) => {
          const mine = c.owner_member_id === member.id
          const latest = pings.find((p) => p.chore_id === c.chore_id)
          const lastDone = done.find((d) => d.chore_id === c.chore_id)
          const coolingDown = latest && Date.now() - new Date(latest.created_at) < COOLDOWN_MIN * 60000
          const info = coverInfo(c)
          const tag = { display: 'block', width: 'fit-content' }

          return (
            <div key={c.chore_id} className="card" style={mine && latest ? { borderColor: '#F3C9AE', background: '#FFF8F3' } : undefined}>
              <div className="row">
                <button className="chore-card row grow" style={{ background: 'none', border: 0, padding: 0 }}
                  onClick={() => setSheet({ type: 'chore', id: c.chore_id })} aria-label={`${c.chore_name} details`}>
                  <span className="icon-box"><Icon name={choreIcon(c.chore_name, c.icon)} /></span>
                  <span className="grow">
                    <span className="bold" style={{ display: 'block', fontSize: 15 }}>{c.chore_name}</span>
                    <span className="small muted row" style={{ gap: 6, marginTop: 2 }}>
                      {c.owner_member_id && <Avatar person={byId[c.owner_member_id]} size={18} />}
                      {!c.owner_member_id ? 'no one (everyone’s away)' : mine ? `you ${words.now}` : c.owner_name}
                    </span>
                    {info && <span className="tag-ping" style={{ ...tag, background: 'var(--accent-soft)', color: 'var(--accent)' }}>{info}</span>}
                    {lastDone && !latest && (
                      <span className="tag-ping" style={{ ...tag, background: 'var(--green-soft)', color: 'var(--green)' }}>
                        done {timeAgo(lastDone.created_at)}{lastDone.member_id !== c.owner_member_id ? ` by ${nameOf(lastDone.member_id)}` : ''} ✓
                      </span>
                    )}
                    {latest && (
                      <span className="tag-ping" style={tag}>
                        {mine
                          ? `${nameOf(latest.from_member)} pinged you ${timeAgo(latest.created_at)}`
                          : `pinged ${timeAgo(latest.created_at)} · ${STATE_LABEL[latest.state]}`}
                      </span>
                    )}
                  </span>
                </button>
                {!mine && c.owner_member_id && (
                  <button className={`btn ${coolingDown ? 'btn-soft' : ''}`} onClick={() => ping(c)} disabled={coolingDown}
                    aria-label={`ping ${c.owner_name} about ${c.chore_name}`} style={coolingDown ? { opacity: 1 } : undefined}>
                    {coolingDown ? 'pinged' : 'ping'}
                  </button>
                )}
                {mine && !latest && (
                  <button className="btn btn-outline" onClick={() => markDone(c)} aria-label={`mark ${c.chore_name} done`}>
                    <Icon name="check" size={16} strokeWidth={2.2} />done
                  </button>
                )}
              </div>

              {mine && latest && (
                <div className="grid-3" style={{ marginTop: 12 }}>
                  <button className={`btn btn-square ${latest.state === 'on_it' ? '' : 'btn-outline'}`}
                    onClick={() => respond(c.chore_id, 'on_it')} disabled={latest.state === 'on_it'} style={{ opacity: 1 }}>on it</button>
                  <button className={`btn btn-square ${latest.state === 'later' ? '' : 'btn-outline'}`}
                    onClick={() => respond(c.chore_id, 'later')} disabled={latest.state === 'later'} style={{ opacity: 1 }}>in an hour</button>
                  <button className="btn btn-square btn-dark" onClick={() => markDone(c)}>done</button>
                </div>
              )}
            </div>
          )
        })}

        <button className="btn btn-outline btn-block" style={{ height: 48 }} onClick={() => setSheet({ type: 'add' })}>
          <Icon name="plus" size={18} />add a chore
        </button>
      </div>

      {openChore && (
        <ChoreSheet
          key={openChore.chore_id}
          chore={openChore}
          words={words}
          mySwap={openSwaps.find((s) => s.chore_id === openChore.chore_id && s.requester === member.id)}
          coverInfo={coverInfo(openChore)}
          onClose={() => setSheet(null)}
          onDone={(msg) => { flash(msg); load() }}
        />
      )}
      {sheet?.type === 'add' && (
        <AddChoreSheet householdId={h} onClose={() => setSheet(null)} onDone={(msg) => { flash(msg); load() }} />
      )}

      {message && <div className="toast" role="status">{message}</div>}
    </section>
  )
}
