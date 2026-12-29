import { useEffect, useState } from 'react'
import { useHouse } from './house'
import Icon from './Icons'
import { pushState, enablePush, disablePush } from './push'

function usePush() {
  const { member } = useHouse()
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { pushState().then(setState) }, [])

  async function turnOn() {
    setBusy(true)
    setError('')
    try {
      await enablePush(member.id)
      setState('on')
    } catch (e) {
      setError(e.message === 'blocked'
        ? 'notifications are blocked. turn them on for chorus in your phone or browser settings.'
        : e.message === 'not allowed' ? 'you dismissed it. tap again whenever you’re ready.' : `couldn’t turn on: ${e.message}`)
      setState(await pushState())
    }
    setBusy(false)
  }

  async function turnOff() {
    setBusy(true)
    await disablePush()
    setState('off')
    setBusy(false)
  }

  return { state, busy, error, turnOn, turnOff }
}

const INSTALL_STEPS = 'open chorus in safari, tap share → add to home screen, then open it from your home screen.'

// settings section
export function NotificationSettings() {
  const { state, busy, error, turnOn, turnOff } = usePush()
  if (!state) return null

  return (
    <section>
      <div className="section-head" style={{ marginTop: 8 }}><h2>notifications</h2></div>
      <div className="card stack">
        {state === 'on' && (
          <>
            <div className="row small"><span style={{ color: 'var(--green)' }}><Icon name="check" size={18} strokeWidth={2.4} /></span>
              <span className="grow">on for this device. you’ll get pings, borrow requests, cover requests, list adds and thank-yous.</span></div>
            <button className="btn btn-outline btn-square" onClick={turnOff} disabled={busy}>turn off on this device</button>
          </>
        )}
        {state === 'off' && (
          <>
            <span className="small">get a buzz when someone pings you, asks to borrow something, or needs a chore covered.</span>
            <button className="btn btn-square" onClick={turnOn} disabled={busy}>turn on notifications</button>
          </>
        )}
        {state === 'needs-install' && <span className="small">on iphone, notifications only work from the home screen app. {INSTALL_STEPS}</span>}
        {state === 'blocked' && <span className="small">notifications are blocked for chorus. turn them on in your phone or browser settings, then come back here.</span>}
        {state === 'unsupported' && <span className="small">this browser can’t do notifications. try chrome, or safari from your home screen.</span>}
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  )
}

// a nudge at the top of home until notifications are on (can be dismissed)
export function NotificationPrompt() {
  const { state, busy, error, turnOn } = usePush()
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('chorus-hide-notify-prompt') === '1' } catch { return false }
  })

  if (hidden || (state !== 'off' && state !== 'needs-install')) return null

  function hide() {
    setHidden(true)
    try { localStorage.setItem('chorus-hide-notify-prompt', '1') } catch { /* fine */ }
  }

  return (
    <div className="card-swap stack" style={{ marginBottom: 8 }}>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <span className="icon-box" style={{ background: '#fff' }}><Icon name="bell" /></span>
        <div className="grow small">
          <b>turn on notifications</b>
          <div className="muted">{state === 'needs-install' ? INSTALL_STEPS : 'so pings actually reach you, even when the app is closed.'}</div>
        </div>
        <button className="icon-btn" style={{ width: 32, height: 32, background: 'transparent', border: 0 }} onClick={hide} aria-label="hide">
          <Icon name="close" size={16} />
        </button>
      </div>
      {state === 'off' && <button className="btn btn-square" onClick={turnOn} disabled={busy}>turn on</button>}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
