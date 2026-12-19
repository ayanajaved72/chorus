import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import StatusBoard from './StatusBoard'
import Chores from './Chores'
import Borrow from './Borrow'
import BorrowInbox from './BorrowInbox'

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

  if (!household) return <p>loading...</p>

  const tabStyle = (t) => ({
    flex: 1, padding: 12, border: 'none', background: 'none',
    color: tab === t ? '#8B83FF' : 'inherit', fontWeight: tab === t ? 700 : 400,
  })

  return (
    <div style={{ maxWidth: 400, margin: '24px auto', textAlign: 'left', paddingBottom: 90 }}>
      <p style={{ margin: 0, opacity: 0.7 }}>{household.name}</p>
      <h1 style={{ marginTop: 4 }}>hey {member.display_name.toLowerCase()}</h1>

      {tab === 'home' && (
        <>
          <BorrowInbox member={member} channelName={'inbox-home-' + member.household_id} />
          <StatusBoard member={member} />
          <Chores member={member} />
        </>
      )}

      {tab === 'borrow' && <Borrow member={member} />}

      {tab === 'settings' && (
        <div>
          <h3>invite code</h3>
          <p style={{ fontSize: 32, letterSpacing: 4, margin: 0 }}>{household.invite_code}</p>
          <button onClick={copyCode}>{copied ? 'copied ✓' : 'copy code'}</button>
          <h3>account</h3>
          <button onClick={() => supabase.auth.signOut()}>log out</button>
        </div>
      )}

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', borderTop: '1px solid #333', background: '#1b1b1f' }}>
        <button style={tabStyle('home')} onClick={() => setTab('home')}>home</button>
        <button style={tabStyle('borrow')} onClick={() => setTab('borrow')}>borrow</button>
        <button style={tabStyle('settings')} onClick={() => setTab('settings')}>settings</button>
      </nav>
    </div>
  )
}