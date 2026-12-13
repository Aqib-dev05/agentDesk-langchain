const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const dateYearFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

export function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  const sameYear = date.getFullYear() === new Date().getFullYear()
  return (sameYear ? dateFormat : dateYearFormat).format(date)
}

export function formatDateTime(iso) {
  if (!iso) return ''
  return `${formatDate(iso)}, ${timeFormat.format(new Date(iso))}`
}

// "Today", "Tomorrow", "Yesterday", otherwise the short date.
export function formatDue(iso) {
  if (!iso) return ''
  const days = Math.round((startOfDay(new Date(iso)) - startOfDay(new Date())) / 86_400_000)
  if (days === 0) return `Today, ${timeFormat.format(new Date(iso))}`
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return formatDate(iso)
}

export const isOverdue = (task) =>
  Boolean(task.due_at) && task.status !== 'done' && new Date(task.due_at) < new Date()

// <input type="datetime-local"> works in local time without a zone.
export function toLocalInput(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null)

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 5) return 'Working late'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export const truncate = (text, length) =>
  text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text
