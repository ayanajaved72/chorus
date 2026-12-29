// "just now", "12 min ago", "3h ago", "2d ago"
export function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  return hrs < 24 ? `${hrs}h ago` : `${Math.floor(hrs / 24)}d ago`
}

// "today", "yesterday", "mon, dec 28"
export function dayLabel(iso) {
  const d = new Date(iso)
  const today = new Date()
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((start(today) - start(d)) / 86400000)
  if (diff === 0) return 'today'
  if (diff === 1) return 'yesterday'
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toLowerCase()
}

// "dec 21 – dec 28"
export function rangeLabel(startIso, endIso) {
  const f = (x) => new Date(x).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toLowerCase()
  return `${f(startIso)} – ${f(endIso)}`
}
