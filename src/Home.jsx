import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import StatusBoard from './StatusBoard'
import Chores from './Chores'
import Borrow from './Borrow'
import BorrowInbox from './BorrowInbox'
import Icon from './Icons'
import RotationSettings from './RotationSettings'

const TABS = [
  { id: 'home', label: 'home', icon: 'home' },
  { id: 'borrow', label: 'borrow', icon: 'borrow' },
  { id: 'settings', label: 'settings', icon: 'settings' },
]

export default function Home({ member }) {
  const [household, setHousehold] = useState(null)
  const [tab, setTab] = useState('home') // 'home' | 'borrow' | 'settings'
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase.from('households').select('name, invite_code').eq('id', member.household_id).single()
      .then(({ data }) => setHousehold(data))
  }, [member.household_id])

  async function copyCode() {
    await navigator.clipboard.writeText(household.invite_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!household) return <p className="page muted">loading...</p>

  return (
    <>
      <main className="page">
        <p className="eyebrow">{household.name}</p>
        <h1>
          {tab === 'home' && `hey ${member.display_name.toLowerCase()}`}
          {tab === 'borrow' && 'can i borrow…'}
          {tab === 'settings' && 'settings'}
        </h1>

        {tab === 'home' && (
          <>
            <div style={{ height: 16 }} />
            <BorrowInbox member={member} channelName={'inbox-home-' + member.household_id} />
            <StatusBoard member={member} />
            <Chores member={member} />
          </>
        )}

        {tab === 'borrow' && <Borrow member={member} />}

        {tab === 'settings' && (
          <div className="stack-lg" style={{ marginTop: 20 }}>
            <RotationSettings member={member} />
            <div className="section-head" style={{ margin: '8px 0 -10px' }}><h2>invite your roommates</h2></div>
            <div className="card-dark">
              <p className="small" style={{ margin: 0, textAlign: 'center', color: '#C9C7D1' }}>invite code</p>
              <p className="code-display">{household.invite_code}</p>
              <button className={`btn btn-block ${copied ? 'btn-success' : ''}`} onClick={copyCode} style={{ height: 46 }}>
                <Icon name={copied ? 'check' : 'copy'} size={18} />
                {copied ? 'copied' : 'copy code'}
              </button>
            </div>
            <p className="small muted" style={{ margin: 0 }}>send this to your roommates so they can join {household.name}.</p>
            <button className="btn btn-outline btn-block" onClick={() => supabase.auth.signOut()}>log out</button>
          </div>
        )}
      </main>

      <nav className="tabbar" aria-label="main">
        <div className="tabbar-inner">
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              <Icon name={t.icon} size={22} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}
