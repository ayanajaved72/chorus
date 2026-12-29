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
  bathroom: 'M4 12h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM6 12V5a2 2 0 0 1 4 0',
  laundry: 'M5 3h14v18H5zM5 7h14M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  fridge: 'M6 3h12v18H6zM6 10h12M9 6v2M9 13v3',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6',
  plant: 'M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5zM8 21h8',
  groceries: 'M3 4h2l2.4 11h10.2L20 8H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
  chevron: 'M9 6l6 6-6 6',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
}

// icons people can pick for a new chore
export const CHORE_ICONS = ['trash', 'dishes', 'floors', 'bathroom', 'laundry', 'fridge', 'groceries', 'plant', 'sparkle']

export default function Icon({ name, size = 20, strokeWidth = 1.8 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] ?? PATHS.home} />
    </svg>
  )
}

// uses the chore's saved icon, or guesses one from its name
export function choreIcon(name = '', saved) {
  if (saved && PATHS[saved]) return saved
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
