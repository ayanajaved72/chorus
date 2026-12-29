import { avatarColor } from './Icons'

// a roommate's photo, or their colored initial if they haven't added one
export default function Avatar({ person, size = 32 }) {
  const box = { width: size, height: size, borderRadius: size / 2, flexShrink: 0 }
  if (!person) return <span className="avatar" aria-hidden="true" style={{ ...box, background: '#EDECEF' }} />
  if (person.avatar_url) {
    return <img className="avatar" src={person.avatar_url} alt="" style={{ ...box, objectFit: 'cover', display: 'block' }} />
  }
  const c = avatarColor(person.colorIndex ?? 0)
  return (
    <span className="avatar" aria-hidden="true"
      style={{ ...box, background: c.bg, color: c.fg, fontSize: Math.round(size * 0.42) }}>
      {(person.display_name ?? '?').charAt(0).toUpperCase()}
    </span>
  )
}
