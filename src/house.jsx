import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

// shares the apartment's roommates (names, photos, statuses) with every screen,
// and keeps them up to date live
const HouseContext = createContext(null)

export function HouseProvider({ member, children }) {
  const h = member.household_id
  const [members, setMembers] = useState([])

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('members')
      .select('id, display_name, avatar_url, rotation_position, away, status_key, status_text, status_expires_at')
      .eq('household_id', h)
      .order('rotation_position')
    setMembers(data ?? [])
  }, [h])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('house-' + h)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: `household_id=eq.${h}` }, load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [h, load])

  const byId = Object.fromEntries(members.map((m, i) => [m.id, { ...m, colorIndex: i }]))
  const me = byId[member.id] ?? { ...member, colorIndex: 0 }
  const nameOf = (id) => (id === member.id ? 'you' : byId[id]?.display_name ?? 'someone')

  return (
    <HouseContext.Provider value={{ h, member, me, members, byId, nameOf, reloadMembers: load }}>
      {children}
    </HouseContext.Provider>
  )
}

export const useHouse = () => useContext(HouseContext)
