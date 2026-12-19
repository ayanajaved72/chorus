import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Icon from './Icons'

function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`
}

// shows (1) borrow requests waiting on YOU and (2) things someone wants back from you
export default function BorrowInbox({ member, channelName }) {
  const h = member.household_id
  const [incoming, setIncoming] = useState([])
  const [owed, setOwed] = useState([])
  const [names, setNames] = useState({})
  const [message, setMessage] = useState('')

  async function load() {
    const [m, inc, own] = await Promise.all([
      supabase.from('members').select('id, display_name').eq('household_id', h),
      supabase.from('borrow_requests').select('*')
        .eq('to_member', member.id).eq('state', 'pending')
        .order('created_at', { ascending: false }),
      supabase.from('borrow_requests').select('*')
        .eq('from_member', member.id).eq('state', 'yes')
        .not('return_requested_at', 'is', null)
        .order('return_requested_at', { ascending: false }),
    ])
    setNames(Object.fromEntries((m.data ?? []).map((x) => [x.id, x.display_name])))
    setIncoming(inc.data ?? [])
    setOwed(own.data ?? [])
  }

  useEffect(() => {
    load()
    const channel = supabase
      .channel(channelName)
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

  async function answer(req, state) {
    const { error } = await supabase.from('borrow_requests')
      .update({ state, responded_at: new Date().toISOString() })
      .eq('id', req.id)
    if (error) return flash("didn't save, try again")
    flash(state === 'yes' ? `told ${names[req.from_member]} yes ✓` : `told ${names[req.from_member]} not this time`)
  }

  async function markReturned(req) {
    const { error } = await supabase.from('borrow_requests')
      .update({ state: 'returned', responded_at: new Date().toISOString() })
      .eq('id', req.id)
    flash(error ? "didn't save, try again" : `marked ${req.item} as returned ✓`)
  }

  if (incoming.length === 0 && owed.length === 0) {
    return message ? <div className="toast" role="status">{message}</div> : null
  }

  return (
    <div className="stack" style={{ marginBottom: 8 }}>
      {owed.map((r) => (
        <div key={r.id} className="card-alert">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="icon-box" style={{ background: 'var(--ping-bg)', color: 'var(--ping-ink)' }}><Icon name="borrow" /></span>
            <div className="grow">
              <div className="bold">{names[r.to_member]} wants this back: {r.item}</div>
              <div className="small muted">asked {timeAgo(r.return_requested_at)}</div>
            </div>
          </div>
          <button className="btn btn-dark btn-square" style={{ width: '100%', marginTop: 12 }} onClick={() => markReturned(r)}>i returned it</button>
        </div>
      ))}

      {incoming.map((r) => (
        <div key={r.id} className="card-alert">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <span className="icon-box" style={{ background: 'var(--ping-bg)', color: 'var(--ping-ink)' }}><Icon name="borrow" /></span>
            <div className="grow">
              <div className="bold">{names[r.from_member]} wants to borrow: {r.item}</div>
              <div className="small muted">
                {timeAgo(r.created_at)}{r.note ? ` · "${r.note}"` : ''}
              </div>
            </div>
          </div>
          <div className="grid-2" style={{ marginTop: 12 }}>
            <button className="btn btn-square" onClick={() => answer(r, 'yes')}>yes, go for it</button>
            <button className="btn btn-square btn-outline" onClick={() => answer(r, 'no')}>not this time</button>
          </div>
        </div>
      ))}

      {message && <div className="toast" role="status">{message}</div>}
    </div>
  )
}
