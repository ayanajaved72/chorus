import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import BorrowInbox from './BorrowInbox'
import { avatarColor } from './Icons'

const QUICK_PICKS = ['charger', 'umbrella', 'a pan', 'hair straightener', 'laundry pods']

function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`
}

// wording from YOUR point of view
function statusText(r, fromMe, names) {
  const them = fromMe ? names[r.to_member] : names[r.from_member]
  if (r.state === 'pending') return fromMe ? `waiting on ${them}` : 'waiting on you'
  if (r.state === 'yes') {
    if (r.return_requested_at) return fromMe ? `${them} wants it back` : 'you asked for it back'
    return fromMe ? `${them} said yes` : 'you said yes · not back yet'
  }
  if (r.state === 'no') return fromMe ? `${them} said no` : 'you said no'
  if (r.state === 'returned') return fromMe ? 'you returned it' : `${them} returned it`
}

export default function Borrow({ member }) {
  const h = member.household_id
  const [roommates, setRoommates] = useState([])
  const [names, setNames] = useState({})
  const [order, setOrder] = useState({}) // member id -> rotation index, for avatar colors
  const [to, setTo] = useState(null)
  const [item, setItem] = useState('')
  const [note, setNote] = useState('')
  const [requests, setRequests] = useState([])
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  async function load() {
    const [m, r] = await Promise.all([
      supabase.from('members').select('id, display_name').eq('household_id', h).order('rotation_position'),
      supabase.from('borrow_requests').select('*').eq('household_id', h)
        .order('created_at', { ascending: false }).limit(20),
    ])
    const everyone = m.data ?? []
    const others = everyone.filter((x) => x.id !== member.id)
    setRoommates(others)
    setNames(Object.fromEntries(everyone.map((x) => [x.id, x.display_name])))
    setOrder(Object.fromEntries(everyone.map((x, i) => [x.id, i])))
    setTo((prev) => prev ?? others[0]?.id ?? null)
    // only show requests you sent or received
    setRequests((r.data ?? []).filter((x) => x.from_member === member.id || x.to_member === member.id))
  }

  useEffect(() => {
    load()
    const channel = supabase
      .channel('borrow-' + h)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'borrow_requests', filter: `household_id=eq.${h}` },
        load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [h])

  function flash(text) {
    setMessage(text)
    setTimeout(() => setMessage(''), 2500)
  }

  async function send(e) {
    e.preventDefault()
    if (!to || !item.trim()) return
    setSending(true)
    const { error } = await supabase.from('borrow_requests').insert({
      household_id: h,
      from_member: member.id,
      to_member: to,
      item: item.trim(),
      note: note.trim() || null,
    })
    setSending(false)
    if (error) return flash("didn't send, try again")
    flash(`asked ${names[to]} for ${item.trim()} ✓`)
    setItem('')
    setNote('')
  }

  async function markReturned(r) {
    const { error } = await supabase.from('borrow_requests')
      .update({ state: 'returned', responded_at: new Date().toISOString() })
      .eq('id', r.id)
    flash(error ? "didn't save, try again" : `marked ${r.item} as returned ✓`)
  }

  async function askBack(r) {
    const { error } = await supabase.from('borrow_requests')
      .update({ return_requested_at: new Date().toISOString() })
      .eq('id', r.id)
    flash(error ? "didn't send, try again" : `asked ${names[r.from_member]} for it back ✓`)
  }

  // requests waiting on you are shown by BorrowInbox, so leave them out of "recent"
  const history = requests.filter((r) => !(r.to_member === member.id && r.state === 'pending'))

  return (
    <div>
      <p className="muted" style={{ margin: '6px 0 18px', fontSize: 15 }}>ask before you take it.</p>

      <BorrowInbox member={member} channelName={'inbox-borrow-' + h} />

      <form onSubmit={send} className="stack-lg" style={{ marginTop: 8 }}>
        <div className="field">
          ask
          {roommates.length === 0 ? (
            <span className="small hint">no roommates yet. share your invite code from settings!</span>
          ) : (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {roommates.map((r) => (
                <button type="button" key={r.id} className={`pill ${to === r.id ? 'active' : ''}`}
                  onClick={() => setTo(r.id)} aria-pressed={to === r.id}>
                  {r.display_name}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="field">
          for
          <input className="input" value={item} onChange={(e) => setItem(e.target.value)} placeholder="hair straightener, charger, a pan…" />
        </label>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: -10 }}>
          {QUICK_PICKS.map((q) => (
            <button type="button" key={q} className="chip" onClick={() => setItem(q)}>{q}</button>
          ))}
        </div>

        <label className="field">
          <span>note <span className="hint">(optional)</span></span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="back tonight, promise" />
        </label>

        <button type="submit" className="btn btn-dark btn-block" disabled={sending || !to || !item.trim()}>
          {sending ? 'sending…' : to ? `send to ${names[to]}` : 'send'}
        </button>
      </form>

      {history.length > 0 && (
        <>
          <div className="section-head"><h2>recent</h2></div>
          <div>
            {history.map((r) => {
              const fromMe = r.from_member === member.id
              const other = fromMe ? r.to_member : r.from_member
              const color = avatarColor(order[other])
              return (
                <div key={r.id} className="history-item">
                  <span className="avatar" style={{ background: color.bg, color: color.fg }}>
                    {(names[other] ?? '?').charAt(0).toUpperCase()}
                  </span>
                  <div className="grow">
                    <div style={{ fontSize: 14, lineHeight: 1.4 }}>
                      {fromMe ? `you asked ${names[r.to_member]} for ${r.item}` : `${names[r.from_member]} asked you for ${r.item}`}
                    </div>
                    <div className="small" style={{ marginTop: 2 }}>
                      <span className="bold">{statusText(r, fromMe, names)}</span>
                      <span className="muted"> · {timeAgo(r.created_at)}</span>
                    </div>
                    {fromMe && r.state === 'yes' && (
                      <button className="btn btn-dark" style={{ height: 38, marginTop: 8 }} onClick={() => markReturned(r)}>i returned it</button>
                    )}
                    {!fromMe && r.state === 'yes' && !r.return_requested_at && (
                      <button className="btn btn-outline" style={{ height: 38, marginTop: 8 }} onClick={() => askBack(r)}>ask for it back</button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {message && <div className="toast" role="status">{message}</div>}
    </div>
  )
}
