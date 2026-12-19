import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import BorrowInbox from './BorrowInbox'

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
      <BorrowInbox member={member} channelName={'inbox-borrow-' + h} />

      <h2>can i borrow...</h2>
      {message && <p style={{ color: '#2F9E6B' }}>{message}</p>}

      <form onSubmit={send} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          ask:{' '}
          {roommates.map((r) => (
            <button type="button" key={r.id} onClick={() => setTo(r.id)} disabled={to === r.id}>
              {r.display_name}
            </button>
          ))}
          {roommates.length === 0 && <span style={{ opacity: 0.7 }}>no roommates yet. share your invite code!</span>}
        </div>

        <label>
          for
          <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="hair straightener, charger, a pan..." style={{ width: '100%' }} />
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {QUICK_PICKS.map((q) => (
            <button type="button" key={q} onClick={() => setItem(q)}>{q}</button>
          ))}
        </div>

        <label>
          note (optional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="back tonight, promise" style={{ width: '100%' }} />
        </label>

        <button type="submit" disabled={sending || !to || !item.trim()}>
          {sending ? 'sending...' : to ? `send to ${names[to]}` : 'send'}
        </button>
      </form>

      {history.length > 0 && <h3>recent</h3>}
      {history.map((r) => {
        const fromMe = r.from_member === member.id
        return (
          <div key={r.id} style={{ borderBottom: '1px solid #333', padding: '8px 0' }}>
            <div>
              {fromMe
                ? `you asked ${names[r.to_member]} for ${r.item}`
                : `${names[r.from_member]} asked you for ${r.item}`}
              {' · '}
              <strong>{statusText(r, fromMe, names)}</strong>
            </div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>{timeAgo(r.created_at)}</div>

            {fromMe && r.state === 'yes' && (
              <button onClick={() => markReturned(r)} style={{ marginTop: 6 }}>i returned it</button>
            )}
            {!fromMe && r.state === 'yes' && !r.return_requested_at && (
              <button onClick={() => askBack(r)} style={{ marginTop: 6 }}>ask for it back</button>
            )}
          </div>
        )
      })}
    </div>
  )
}