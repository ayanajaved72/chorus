import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { useHouse } from './house'
import Avatar from './Avatar'
import Icon from './Icons'
import { timeAgo } from './time'

const QUICK_PICKS = ['paper towels', 'toilet paper', 'dish soap', 'trash bags', 'sponges', 'hand soap', 'laundry pods']

// the shared "we're out of ___" list
export default function Supplies() {
  const { h, member, byId, nameOf } = useHouse()
  const [items, setItems] = useState([])
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
    const { data } = await supabase.from('supplies').select('*')
      .eq('household_id', h)
      .or(`restocked_at.is.null,restocked_at.gte."${weekAgo}"`)
      .order('created_at', { ascending: false })
    setItems(data ?? [])
  }

  useEffect(() => {
    load()
    const channel = supabase
      .channel('supplies-' + h)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'supplies', filter: `household_id=eq.${h}` }, load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [h])

  function flash(t) {
    setMessage(t)
    setTimeout(() => setMessage(''), 2500)
  }

  const needed = items.filter((i) => !i.restocked_at)
  const gotten = items.filter((i) => i.restocked_at)

  async function add(item) {
    const name = item.trim().toLowerCase()
    if (!name) return
    if (needed.some((i) => i.item.toLowerCase() === name)) return flash(`${name} is already on the list`)
    const { error } = await supabase.from('supplies').insert({ household_id: h, item: name, added_by: member.id })
    if (error) return flash("didn't save, try again")
    flash(`added ${name} ✓`)
    setText('')
    load()
  }

  async function gotIt(s) {
    const { error } = await supabase.from('supplies')
      .update({ restocked_by: member.id, restocked_at: new Date().toISOString() }).eq('id', s.id)
    flash(error ? "didn't save, try again" : `got ${s.item} ✓ thank you`)
    load()
  }

  async function undo(s) {
    await supabase.from('supplies').update({ restocked_by: null, restocked_at: null }).eq('id', s.id)
    load()
  }

  async function remove(s) {
    await supabase.from('supplies').delete().eq('id', s.id)
    flash(`removed ${s.item}`)
    load()
  }

  return (
    <div>
      <p className="muted" style={{ margin: '6px 0 18px', fontSize: 15 }}>add it when it runs out. whoever’s at the store grabs it.</p>

      <form onSubmit={(e) => { e.preventDefault(); add(text) }} className="row" style={{ gap: 8 }}>
        <label className="sr-only" htmlFor="supply">we're out of</label>
        <input id="supply" className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="we’re out of…" />
        <button type="submit" className="btn btn-dark" style={{ height: 48, borderRadius: 14 }} disabled={!text.trim()} aria-label="add to list">
          <Icon name="plus" size={18} />add
        </button>
      </form>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {QUICK_PICKS.filter((q) => !needed.some((i) => i.item === q)).map((q) => (
          <button key={q} className="chip" onClick={() => add(q)}>{q}</button>
        ))}
      </div>

      <div className="section-head"><h2>need to get</h2>{needed.length > 0 && <span className="small muted">{needed.length}</span>}</div>
      {needed.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>nothing needed. the apartment is stocked.</p>
      ) : (
        <div className="stack">
          {needed.map((s) => (
            <div key={s.id} className="card row">
              <span className="icon-box"><Icon name="groceries" /></span>
              <div className="grow">
                <div className="bold" style={{ fontSize: 15 }}>{s.item}</div>
                <div className="tiny muted">added by {nameOf(s.added_by)} · {timeAgo(s.created_at)}</div>
              </div>
              {s.added_by === member.id && (
                <button className="icon-btn" style={{ width: 36, height: 36 }} onClick={() => remove(s)} aria-label={`remove ${s.item}`}>
                  <Icon name="close" size={16} />
                </button>
              )}
              <button className="btn" onClick={() => gotIt(s)}>got it</button>
            </div>
          ))}
        </div>
      )}

      {gotten.length > 0 && (
        <>
          <div className="section-head"><h2>recently got</h2></div>
          <div className="card" style={{ padding: '2px 14px' }}>
            {gotten.map((s) => (
              <div key={s.id} className="history-item" style={{ alignItems: 'center' }}>
                <Avatar person={byId[s.restocked_by]} size={28} />
                <div className="grow small">
                  <span style={{ textDecoration: 'line-through', color: 'var(--muted)' }}>{s.item}</span>
                  <span className="muted"> · {nameOf(s.restocked_by)} got it {timeAgo(s.restocked_at)}</span>
                </div>
                {s.restocked_by === member.id && <button className="link-btn small" onClick={() => undo(s)}>undo</button>}
              </div>
            ))}
          </div>
        </>
      )}

      {message && <div className="toast" role="status">{message}</div>}
    </div>
  )
}
