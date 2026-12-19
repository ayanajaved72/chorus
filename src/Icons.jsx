// simple stroke icons, colored by the text color around them
const PATHS = {
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  dishes: 'M5 12h14a7 7 0 0 1-14 0zM12 4v4M8 5v3M16 5v3',
  floors: 'M12 3v11M7 14h10l2 7H5z',
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  borrow: 'M7 7h11l-3-3M17 17H6l3 3',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  check: 'M5 12l5 5 9-10',
  newHome: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM12 11v6M9 14h6',
  join: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
  copy: 'M9 9h10v10H9zM5 15V5h10',
}

export default function Icon({ name, size = 20, strokeWidth = 1.8 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] ?? PATHS.home} />
    </svg>
  )
}

// picks an icon from a chore's name
export function choreIcon(name = '') {
  const n = name.toLowerCase()
  if (n.includes('trash')) return 'trash'
  if (n.includes('dish')) return 'dishes'
  return 'floors'
}

// one color pair per roommate, by their spot in the rotation
const AVATAR_COLORS = [
  { bg: '#ECEAFB', fg: '#4F46C8' },
  { bg: '#E3F3EA', fg: '#1F6B47' },
  { bg: '#FDEBDF', fg: '#A8400F' },
  { bg: '#EDECEF', fg: '#4A4853' },
]
export function avatarColor(index = 0) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length]
}
