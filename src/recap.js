import { supabase } from './supabaseClient'

// builds the recap for the rotation period before this one:
// who had what, how often it got done, pings, and who covered for whom
export async function loadRecap(h) {
  const { data: per } = await supabase.rpc('current_period', { h })
  if (per == null) return null
  const prev = per - 1

  const [prevB, curB, owners, hh] = await Promise.all([
    supabase.rpc('period_bounds', { h, p: prev }),
    supabase.rpc('period_bounds', { h, p: per }),
    supabase.rpc('chore_owners_at', { h, p: prev }),
    supabase.from('households').select('rotation_every').eq('id', h).single(),
  ])
  const bounds = prevB.data?.[0]
  if (!bounds) return null

  const [comp, pings, swaps] = await Promise.all([
    supabase.from('chore_completions').select('chore_id, member_id').eq('household_id', h).eq('period', prev),
    supabase.from('pings').select('chore_id').eq('household_id', h)
      .gte('created_at', bounds.starts_at).lt('created_at', bounds.ends_at),
    supabase.from('chore_swaps').select('chore_id, requester, accepter').eq('household_id', h)
      .eq('period', prev).eq('state', 'accepted'),
  ])

  const completions = comp.data ?? []
  const chores = (owners.data ?? []).map((o) => ({
    id: o.chore_id,
    name: o.chore_name,
    icon: o.icon,
    owner: o.owner_member_id,
    doneCount: completions.filter((c) => c.chore_id === o.chore_id).length,
    doers: [...new Set(completions.filter((c) => c.chore_id === o.chore_id).map((c) => c.member_id))],
    pingCount: (pings.data ?? []).filter((p) => p.chore_id === o.chore_id).length,
  }))

  return {
    every: hh.data?.rotation_every ?? 'week',
    startsAt: bounds.starts_at,
    endsAt: bounds.ends_at,
    currentStart: curB.data?.[0]?.starts_at,
    total: completions.length,
    chores,
    swaps: swaps.data ?? [],
  }
}
