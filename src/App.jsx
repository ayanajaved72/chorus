import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Auth from './Auth'
import Setup from './Setup'
import Home from './Home'

// keep everyone on the newest version: check for updates whenever the app is opened
// or comes back to the front, and reload once a new version takes over
function useAutoUpdate() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const hadController = Boolean(navigator.serviceWorker.controller)
    let reloaded = false
    const onChange = () => {
      if (!hadController || reloaded) return // first install, nothing old to replace
      reloaded = true
      window.location.reload()
    }
    navigator.serviceWorker.addEventListener('controllerchange', onChange)
    const check = () => {
      if (document.visibilityState !== 'visible') return
      navigator.serviceWorker.getRegistration().then((reg) => reg?.update()).catch(() => {})
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onChange)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
}

export default function App() {
  useAutoUpdate()
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [member, setMember] = useState(undefined) // undefined = still checking, null = not in an apartment

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  async function loadMember(userId) {
    const { data } = await supabase.from('members').select('*').eq('user_id', userId).maybeSingle()
    setMember(data)
  }

  useEffect(() => {
    if (session) loadMember(session.user.id)
    else setMember(undefined)
  }, [session])

  if (loading) return <p className="page muted">loading...</p>
  if (!session) return <Auth />
  if (member === undefined) return <p className="page muted">loading...</p>
  if (member === null) return <Setup onDone={() => loadMember(session.user.id)} />
  return <Home member={member} />
}