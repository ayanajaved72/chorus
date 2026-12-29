import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Icon, { choreIcon, CHORE_ICONS } from './Icons'
import { useHouse } from './house'
import Avatar from './Avatar'
import { dayLabel } from './time'

// a panel that slides up from the bottom; tap outside or press Esc to close
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        {children}
      </div>
    </div>
  )
}

// details for one chore: who has it, instructions, cover request, remove
export function ChoreSheet({ chore, words, mySwap, coverInfo, onClose, onDone }) {
  const { member, byId, nameOf } = useHouse()
  const mine = chore.owner_member_id === member.id
  const [history, setHistory] = useState(null)

  // the last few times this chore was done
  useEffect(() => {
    supabase.from('chore_completions').select('id, member_id, created_at')
      .eq('chore_id', chore.chore_id).order('created_at', { ascending: false }).limit(6)
      .then(({ data }) => setHistory(data ?? []))
  }, [chore.chore_id])
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(chore.description ?? '')
  const [agreed, setAgreed] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action, successMsg, close = true) {
    setBusy(true)
    setError('')
    const { error } = await action()
    setBusy(false)
    if (error) {
      setError(error.message.includes('already') || error.message.includes('isn') ? error.message : "didn't save, try again")
      return false
    }
    onDone(successMsg)
    if (close) onClose()
    return true
  }

  const saveInstructions = () =>
    run(() => supabase.from('chores').update({ description: text.trim() || null }).eq('id', chore.chore_id),
      'instructions saved ✓', false).then((ok) => { if (ok) setEditing(false) })

  const askCover = () => run(() => supabase.rpc('request_swap', { c: chore.chore_id }), 'asked the house to cover ✓')
  const cancelCover = () => run(() => supabase.rpc('cancel_swap', { s: mySwap.id }), 'request cancelled')
  const remove = () => run(() => supabase.from('chores').delete().eq('id', chore.chore_id), `removed ${chore.chore_name}`)

  const ownerLine = chore.owner_member_id
    ? `${mine ? 'you' : chore.owner_name} ${words.now}`
    : 'no one right now (everyone’s away)'

  return (
    <Sheet title={chore.chore_name} onClose={onClose}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="icon-box" style={{ width: 48, height: 48 }}><Icon name={choreIcon(chore.chore_name, chore.icon)} size={24} /></span>
        <div className="grow">
          <h2 className="title" style={{ fontSize: 24, margin: 0 }}>{chore.chore_name}</h2>
          <p className="small muted" style={{ margin: '2px 0 0' }}>{ownerLine}</p>
          {coverInfo && <span className="tag-ping" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{coverInfo}</span>}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="close"><Icon name="close" /></button>
      </div>

      {/* instructions */}
      <div className="section-head" style={{ marginTop: 24 }}>
        <h2>how to do it</h2>
        {!editing && <button className="link-btn" onClick={() => { setText(chore.description ?? ''); setEditing(true) }}>edit</button>}
      </div>
      {editing ? (
        <div className="stack">
          <label className="sr-only" htmlFor="instructions">instructions</label>
          <textarea id="instructions" className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus
            placeholder={'e.g.\nwipe counters + stovetop\nsweep kitchen and living room\nshake out the mat'} />
          <div className="grid-2">
            <button className="btn btn-outline btn-square" onClick={() => setEditing(false)}>cancel</button>
            <button className="btn btn-dark btn-square" onClick={saveInstructions} disabled={busy}>save</button>
          </div>
        </div>
      ) : (
        <div className="card">
          {chore.description
            ? <p className="instructions">{chore.description}</p>
            : <p className="small muted" style={{ margin: 0 }}>no instructions yet. add some so everyone agrees on what “done” means.</p>}
        </div>
      )}

      {/* ask the house to cover */}
      {mine && !chore.swapped && (
        <>
          <div className="section-head"><h2>can’t do it {words.now}?</h2></div>
          {mySwap ? (
            <div className="card-swap stack">
              <span className="small">you asked the house to cover this. waiting for someone to say yes.</span>
              <button className="btn btn-outline btn-square" onClick={cancelCover} disabled={busy}>cancel request</button>
            </div>
          ) : (
            <div className="card stack">
              <label className="row small" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
                  style={{ width: 20, height: 20, marginTop: 1, accentColor: 'var(--accent)', flexShrink: 0 }} />
                <span>i’ll do the chore of whoever covers for me {words.next}</span>
              </label>
              <button className="btn btn-square" onClick={askCover} disabled={!agreed || busy}>
                <Icon name="swap" size={18} />ask the house to cover
              </button>
            </div>
          )}
        </>
      )}

      {/* history */}
      <div className="section-head"><h2>recently done</h2></div>
      {history && history.length === 0 && <p className="small muted" style={{ margin: 0 }}>not marked done yet.</p>}
      {history && history.length > 0 && (
        <div className="card" style={{ padding: '4px 14px' }}>
          {history.map((d) => (
            <div key={d.id} className="history-item" style={{ alignItems: 'center', padding: '10px 0' }}>
              <Avatar person={byId[d.member_id]} size={28} />
              <span className="grow small">{nameOf(d.member_id)}</span>
              <span className="tiny muted">{dayLabel(d.created_at)}</span>
            </div>
          ))}
        </div>
      )}

      {error && <p className="error" style={{ marginTop: 12 }}>{error}</p>}

      {/* remove */}
      <div style={{ marginTop: 28, textAlign: 'center' }}>
        {confirmRemove ? (
          <div className="card stack">
            <span className="small">remove <b>{chore.chore_name}</b> for everyone? its pings and instructions go too.</span>
            <div className="grid-2">
              <button className="btn btn-outline btn-square" onClick={() => setConfirmRemove(false)}>keep it</button>
              <button className="btn btn-square" style={{ background: 'var(--error)' }} onClick={remove} disabled={busy}>remove</button>
            </div>
          </div>
        ) : (
          <button className="link-btn" style={{ color: 'var(--error)' }} onClick={() => setConfirmRemove(true)}>remove this chore</button>
        )}
      </div>
    </Sheet>
  )
}

// add a new chore to the rotation
export function AddChoreSheet({ householdId, onClose, onDone }) {
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('sparkle')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function add(e) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    const { error } = await supabase.rpc('add_chore', {
      h: householdId, chore_name: name.trim(), chore_icon: icon, chore_description: text,
    })
    setBusy(false)
    if (error) return setError("didn't save, try again")
    onDone(`added ${name.trim()} ✓`)
    onClose()
  }

  return (
    <Sheet title="add a chore" onClose={onClose}>
      <form onSubmit={add} className="stack-lg">
        <div className="row">
          <h2 className="title grow" style={{ fontSize: 24, margin: 0 }}>add a chore</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="close"><Icon name="close" /></button>
        </div>

        <label className="field">
          name
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. bathroom, laundry, groceries" required autoFocus />
        </label>

        <div className="field">
          icon
          <div className="icon-pick">
            {CHORE_ICONS.map((i) => (
              <button type="button" key={i} className={icon === i ? 'active' : ''} onClick={() => setIcon(i)}
                aria-label={i} aria-pressed={icon === i}>
                <Icon name={i} size={22} />
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>how to do it <span className="hint">(optional)</span></span>
          <textarea className="input" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={'e.g.\nscrub sink + toilet\nrestock toilet paper'} />
        </label>

        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn btn-dark btn-block" disabled={busy || !name.trim()}>add to the rotation</button>
      </form>
    </Sheet>
  )
}
