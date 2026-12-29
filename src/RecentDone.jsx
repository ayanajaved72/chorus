import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { useHouse } from './house'
import Avatar from './Avatar'
import Icon, { choreIcon } from './Icons'
import { Sheet } from './ChoreSheets'
import { loadRecap } from './recap'
import { timeAgo, dayLabel, rangeLabel } from './time'

const EMOJIS = ['🙏', '✨', '🔥']

// press-and-hold detection. uses touch events on phones (more reliable on iPhone)
// and mouse events on laptops
function useLongPress(onLongPress, ms = 400) {
  const timer = useRef(null)
  const fired = useRef(false)
  const startPos = useRef(null)
  const begin = (arg, x, y) => {
    fired.current = false
    startPos.current = { x, y }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { fired.current = true; onLongPress(arg) }, ms)
  }
  const cancel = () => clearTimeout(timer.current)
  return {
    bind: (arg) => ({
      onTouchStart: (e) => begin(arg, e.touches[0].clientX, e.touches[0].clientY),
      onTouchMove: (e) => {
        const p = startPos.current
        if (p && Math.hypot(e.touches[0].clientX - p.x, e.touches[0].clientY - p.y) > 10) cancel()
      },
      onTouchEnd: (e) => { cancel(); if (fired.current) e.preventDefault() },
      onTouchCancel: cancel,
      onMouseDown: (e) => begin(arg, e.clientX, e.clientY),
      onMouseUp: cancel,
      onMouseLeave: cancel,
      onContextMenu: (e) => { e.preventDefault(); cancel(); fired.current = true; onLongPress(arg) },
    }),
    // true right after a long press, so the tap that ends it doesn't also toggle the reaction
    consumed: () => { const f = fired.current; fired.current = false; return f },
  }
}

// small overlapping photos of who reacted. tap to see the full list
function ReactorStack({ list, onOpen }) {
  const { byId } = useHouse()
  const people = [...new Set(list.map((r) => r.member_id))]
  if (people.length === 0) return null
  return (
    <button className="reactor-stack" onClick={onOpen} aria-label={`see who reacted (${people.length})`}>
      {people.slice(0, 3).map((id, i) => (
        <span key={id} style={{ marginLeft: i ? -8 : 0, borderRadius: '50%', border: '2px solid #fff', display: 'flex' }}>
          <Avatar person={byId[id]} size={22} />
        </span>
      ))}
      {people.length > 3 && <span className="tiny muted" style={{ marginLeft: 4 }}>+{people.length - 3}</span>}
    </button>
  )
}

// who reacted, grouped by emoji (the one you held first)
function WhoReacted({ list, first, onClose }) {
  const { byId, nameOf } = useHouse()
  const emojis = [first, ...EMOJIS.filter((e) => e !== first)].filter((e) => list.some((r) => r.emoji === e))
  return (
    <Sheet title="reactions" onClose={onClose}>
      <div className="row">
        <h2 className="title grow" style={{ fontSize: 22, margin: 0 }}>reactions</h2>
        <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="close" /></button>
      </div>
      {emojis.map((e) => (
        <div key={e}>
          <div className="section-head" style={{ marginTop: 18 }}><h2>{e} {list.filter((r) => r.emoji === e).length}</h2></div>
          <div className="card" style={{ padding: '2px 14px' }}>
            {list.filter((r) => r.emoji === e).map((r) => (
              <div key={r.member_id} className="history-item" style={{ alignItems: 'center', padding: '10px 0' }}>
                <Avatar person={byId[r.member_id]} size={34} />
                <span className="grow" style={{ fontSize: 15 }}>{nameOf(r.member_id)}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  )
}

// reaction buttons under a finished chore. tap to react, hold to see who reacted
function Reactions({ completion, reactions, onToggle }) {
  const { member } = useHouse()
  const [showWho, setShowWho] = useState(null) // emoji to show first, or null
  const press = useLongPress((emoji) => setShowWho(emoji))
  const mineDone = completion.member_id === member.id
  const forThis = reactions.filter((r) => r.completion_id === completion.id)
  const sheet = showWho && <WhoReacted list={forThis} first={showWho} onClose={() => setShowWho(null)} />

  if (mineDone) {
    // you can't thank yourself, so tapping just shows who thanked you
    if (forThis.length === 0) return null
    return (
      <div className="row" style={{ gap: 6, marginTop: 6 }}>
        {EMOJIS.filter((e) => forThis.some((r) => r.emoji === e)).map((e) => (
          <button key={e} className="chip reaction-chip" onClick={() => setShowWho(e)}
            aria-label={`see who sent ${e}`}
            style={{ height: 32, minWidth: 44, background: '#fff', border: '1px solid var(--line)', color: 'var(--ink)' }}>
            {e} {forThis.filter((r) => r.emoji === e).length}
          </button>
        ))}
        <ReactorStack list={forThis} onOpen={() => setShowWho(forThis[0].emoji)} />
        {sheet}
      </div>
    )
  }

  return (
    <div className="row" style={{ gap: 6, marginTop: 6 }}>
      {EMOJIS.map((e) => {
        const count = forThis.filter((r) => r.emoji === e).length
        const mine = forThis.some((r) => r.emoji === e && r.member_id === member.id)
        return (
          <button key={e} className="chip reaction-chip" {...(count > 0 ? press.bind(e) : {})}
            onClick={() => { if (!press.consumed()) onToggle(completion, e, mine) }}
            aria-pressed={mine} aria-label={`${mine ? 'remove' : 'send'} ${e}${count ? `, ${count} so far. hold to see who` : ''}`}
            style={{ height: 32, minWidth: 44, background: mine ? 'var(--accent-soft)' : '#fff',
              border: `1px solid ${mine ? '#C9C3F2' : 'var(--line)'}`, color: 'var(--ink)' }}>
            {e}{count > 0 ? ` ${count}` : ''}
          </button>
        )
      })}
      <ReactorStack list={forThis} onOpen={() => setShowWho(forThis[0].emoji)} />
      {sheet}
    </div>
  )
}

// the recap for last week (or yesterday, or the last 2 weeks)
export function RecapBlock({ recap, compact = false }) {
  const { byId, nameOf } = useHouse()
  if (!recap) return null
  const label = recap.every === 'day' ? 'yesterday' : recap.every === '2weeks' ? 'last rotation' : 'last week'
  const skipped = recap.chores.filter((c) => c.doneCount === 0)
  const shown = compact ? recap.chores.slice(0, 3) : recap.chores

  return (
    <div className="card stack" style={{ gap: 12 }}>
      <div>
        <div className="tiny muted">{label} · {rangeLabel(recap.startsAt, recap.endsAt)}</div>
        <div className="title" style={{ fontSize: 22, marginTop: 2 }}>
          {recap.total} chore{recap.total === 1 ? '' : 's'} done
          {skipped.length === 0 && recap.chores.length > 0 ? ' · nothing skipped' : ''}
        </div>
      </div>

      {shown.map((c) => (
        <div key={c.id} className="row" style={{ alignItems: 'flex-start' }}>
          <span className="icon-box" style={{ width: 34, height: 34, borderRadius: 10 }}><Icon name={choreIcon(c.name, c.icon)} size={17} /></span>
          <div className="grow small">
            <div><b>{c.name}</b> <span className="muted">· {nameOf(c.owner)}</span></div>
            <div className="muted">
              {c.doneCount === 0 ? 'not marked done' : `done ${c.doneCount}×${c.doers.some((d) => d !== c.owner) ? ` (helped by ${c.doers.filter((d) => d !== c.owner).map(nameOf).join(', ')})` : ''}`}
              {c.pingCount > 0 ? ` · pinged ${c.pingCount}×` : ''}
            </div>
          </div>
          {c.doneCount > 0 && <Avatar person={byId[c.doers[0]]} size={26} />}
        </div>
      ))}
      {compact && recap.chores.length > 3 && <span className="tiny muted">+ {recap.chores.length - 3} more</span>}

      {recap.swaps.map((s, i) => (
        <div key={i} className="small" style={{ color: 'var(--accent)' }}>
          ↔ {nameOf(s.accepter)} covered {(recap.chores.find((c) => c.id === s.chore_id)?.name ?? 'a chore').toLowerCase()} for {nameOf(s.requester)}
        </div>
      ))}
    </div>
  )
}

// full history + recap, in a slide-up panel
function HistorySheet({ onClose, reactions, onToggle }) {
  const { h, byId, nameOf } = useHouse()
  const [items, setItems] = useState(null)
  const [recap, setRecap] = useState(null)

  useEffect(() => {
    supabase.from('chore_completions').select('id, chore_id, member_id, created_at, chores(name, icon)')
      .eq('household_id', h).order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => setItems(data ?? []))
    loadRecap(h).then(setRecap)
  }, [h])

  // group by day
  const groups = []
  for (const it of items ?? []) {
    const label = dayLabel(it.created_at)
    const g = groups.find((x) => x.label === label)
    g ? g.items.push(it) : groups.push({ label, items: [it] })
  }

  return (
    <Sheet title="history" onClose={onClose}>
      <div className="row">
        <h2 className="title grow" style={{ fontSize: 24, margin: 0 }}>history</h2>
        <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="close" /></button>
      </div>

      {recap && <div style={{ marginTop: 16 }}><RecapBlock recap={recap} /></div>}

      {items && items.length === 0 && <p className="small muted" style={{ marginTop: 20 }}>nothing marked done yet.</p>}
      {groups.map((g) => (
        <div key={g.label}>
          <div className="section-head"><h2>{g.label}</h2></div>
          <div className="card" style={{ padding: '2px 14px' }}>
            {g.items.map((it) => (
              <div key={it.id} className="history-item">
                <Avatar person={byId[it.member_id]} size={32} />
                <div className="grow">
                  <div className="small"><b>{nameOf(it.member_id)}</b> did {(it.chores?.name ?? 'a chore').toLowerCase()}</div>
                  <div className="tiny muted">{new Date(it.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase()}</div>
                  <Reactions completion={it} reactions={reactions} onToggle={onToggle} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  )
}

// "recently done" on the home tab, with reactions and a recap card after the chores flip
export default function RecentDone() {
  const { h, member, byId, nameOf } = useHouse()
  const [items, setItems] = useState([])
  const [reactions, setReactions] = useState([])
  const [recap, setRecap] = useState(null)
  const [showHistory, setShowHistory] = useState(false)

  async function load() {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
    const { data } = await supabase.from('chore_completions')
      .select('id, chore_id, member_id, created_at, chores(name, icon)')
      .eq('household_id', h).gte('created_at', weekAgo)
      .order('created_at', { ascending: false }).limit(60)
    const list = data ?? []
    setItems(list)
    if (list.length) {
      const { data: rx } = await supabase.from('completion_reactions')
        .select('completion_id, member_id, emoji').in('completion_id', list.map((x) => x.id))
      setReactions(rx ?? [])
    } else setReactions([])
  }

  useEffect(() => {
    load()
    loadRecap(h).then(setRecap)
    const channel = supabase
      .channel('done-' + h)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chore_completions', filter: `household_id=eq.${h}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'completion_reactions' }, load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [h])

  async function toggle(completion, emoji, mine) {
    if (mine) {
      await supabase.from('completion_reactions').delete()
        .eq('completion_id', completion.id).eq('member_id', member.id).eq('emoji', emoji)
    } else {
      await supabase.from('completion_reactions').insert({ completion_id: completion.id, member_id: member.id, emoji })
    }
    load()
  }

  // show the recap card for the first day after chores flip (weekly / 2-week schedules)
  const showRecap = recap && recap.every !== 'day' && recap.currentStart
    && Date.now() - new Date(recap.currentStart).getTime() < 24 * 3600 * 1000
    && (recap.total > 0 || recap.chores.length > 0)

  return (
    <section>
      {showRecap && (
        <>
          <div className="section-head"><h2>your recap</h2></div>
          <RecapBlock recap={recap} compact />
        </>
      )}

      <div className="section-head">
        <h2>recently done</h2>
        <button className="link-btn" onClick={() => setShowHistory(true)}>history & recap</button>
      </div>

      {items.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>nothing yet. tap <b>done</b> on your chore when you finish it.</p>
      ) : (
        <div className="card" style={{ padding: '2px 14px' }}>
          {items.slice(0, 5).map((it) => (
            <div key={it.id} className="history-item">
              <Avatar person={byId[it.member_id]} size={32} />
              <div className="grow">
                <div className="small"><b>{nameOf(it.member_id)}</b> did {(it.chores?.name ?? 'a chore').toLowerCase()}</div>
                <div className="tiny muted">{timeAgo(it.created_at)}</div>
                <Reactions completion={it} reactions={reactions} onToggle={toggle} />
              </div>
            </div>
          ))}
        </div>
      )}

      {showHistory && <HistorySheet onClose={() => setShowHistory(false)} reactions={reactions} onToggle={toggle} />}
    </section>
  )
}
