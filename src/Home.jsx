import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export default function Home({ member }) {
  const [household, setHousehold] = useState(null)
  const [members, setMembers] = useState([])
  const [chores, setChores] = useState([])
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const h = member.household_id
    supabase.from('households').select('name, invite_code').eq('id', h).single()
      .then(({ data }) => setHousehold(data))
    supabase.from('members').select('id, display_name, status_text').eq('household_id', h).order('rotation_position')
      .then(({ data }) => setMembers(data ?? []))
    supabase.rpc('chore_owners', { h })
      .then(({ data }) => setChores(data ?? []))
  }, [member.household_id])

  async function copyCode() {
    await navigator.clipboard.writeText(household.invite_code)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!household) return <p>loading...</p>

  return (
    <div style={{ maxWidth: 360, margin: '40px auto', textAlign: 'left' }}>
      <p>{household.name}</p>
      <h1>hey {member.display_name.toLowerCase()}</h1>

      <h3>invite code</h3>
      <p style={{ fontSize: 32, letterSpacing: 4, margin: 0 }}>{household.invite_code}</p>
      <button onClick={copyCode}>{copied ? 'copied ✓' : 'copy code'}</button>

      <h3>who's in</h3>
      <ul>
        {members.map((m) => (
          <li key={m.id}>{m.display_name}{m.id === member.id ? ' (you)' : ''}</li>
        ))}
      </ul>

      <h3>this week's chores</h3>
      <ul>
        {chores.map((c) => (
          <li key={c.chore_id}>
            {c.chore_name}: {c.owner_member_id === member.id ? 'you' : c.owner_name}
          </li>
        ))}
      </ul>

      <button onClick={() => supabase.auth.signOut()}>log out</button>
    </div>
  )
}