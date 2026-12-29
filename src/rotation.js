// helpers for describing the rotation schedule in words

export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

export function hourLabel(h) {
  if (h === 0) return '12am'
  if (h === 12) return '12pm'
  return h < 12 ? `${h}am` : `${h - 12}pm`
}

// "rotates sundays 9pm" / "rotates daily 8am" / "rotates every other sunday 9pm"
export function rotationLabel(hh) {
  if (!hh) return ''
  const time = hourLabel(hh.rotation_hour)
  if (hh.rotation_every === 'day') return `rotates daily ${time}`
  if (hh.rotation_every === '2weeks') return `rotates every other ${DAYS[hh.rotation_dow].slice(0, 3)} ${time}`
  return `rotates ${DAYS[hh.rotation_dow].slice(0, 3)} ${time}`
}

// how to say "this period" / "next period" for the schedule
export function periodWords(every) {
  if (every === 'day') return { now: 'today', next: 'tomorrow' }
  if (every === '2weeks') return { now: 'this rotation', next: 'next rotation' }
  return { now: 'this week', next: 'next week' }
}
