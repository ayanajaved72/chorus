import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { HouseProvider, useHouse } from './house'
import StatusBoard from './StatusBoard'
import Chores from './Chores'
import RecentDone from './RecentDone'
import Supplies from './Supplies'
import Borrow from './Borrow'
import BorrowInbox from './BorrowInbox'
import RotationSettings from './RotationSettings'
import Profile from './Profile'
import { NotificationSettings, NotificationPrompt } from './Notifications'
import Avatar from './Avatar'
import Icon from './Icons'

const TABS = [
  { id: 'home', label: 'home', icon: 'home', title: null },
  { id: 'list', label: 'list', icon: 'list', title: 'we’re out of…' },
  { id: 'borrow', label: 'borrow', icon: 'borrow', title: 'can i borrow…' },
  { id: 'settings', label: 'settings', icon: 'settings', title: 'settings' },
]

function Screens() {
  const { h, member, me } = useHouse()
  const [household, setHousehold] = useState(null)
  const [tab, setTab] = useState('home')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase.from('households').select('name, invite_code').eq('id', h).single()
      .then(({ data }) => setHousehold(data))
  }, [h])

  function go(t) {
    setTab(t)
    window.scrollTo(0, 0)
  }

  async function copyCode() {
    await navigator.clipboard.writeText(household.invite_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!household) return <p className="page muted">loading...</p>
  const current = TABS.find((t) => t.id === tab)

  return (
    <>
      <main className="page">
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div className="grow">
            <p className="eyebrow">{household.name}</p>
            <h1>{current.title ?? `hey ${(me.display_name ?? member.display_name).toLowerCase()}`}</h1>
          </div>
          {tab === 'home' && (
            <button onClick={() => go('settings')} aria-label="your profile" style={{ padding: 0, border: 0, background: 'none', borderRadius: '50%' }}>
              <Avatar person={me} size={44} />
            </button>
          )}
        </div>

        {tab === 'home' && (
          <>
            <div style={{ height: 16 }} />
            <NotificationPrompt />
            <BorrowInbox channelName={'inbox-home-' + h} />
            <StatusBoard />
            <Chores />
            <RecentDone />
          </>
        )}

        {tab === 'list' && <Supplies />}

        {tab === 'borrow' && <Borrow member={member} />}

        {tab === 'settings' && (
          <div className="stack-lg" style={{ marginTop: 20 }}>
            <Profile />
            <NotificationSettings />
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
              onClick={() => go(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
              <Icon name={t.icon} size={22} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  )
}

export default function Home({ member }) {
  return (
    <HouseProvider member={member}>
      <Screens />
    </HouseProvider>
  )
}
