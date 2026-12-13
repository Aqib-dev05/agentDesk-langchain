// Values mirror the backend's Literal types (backend/src/models/schemas.py).
// Class names are written out in full so Tailwind can detect them.

export const TASK_STATUSES = [
  { value: 'pending', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

export const TASK_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export const PROJECT_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
]

export const labelFor = (options, value) =>
  options.find((option) => option.value === value)?.label ?? value

export const STATUS_TONE = {
  pending: 'slate',
  in_progress: 'blue',
  done: 'green',
  active: 'green',
  on_hold: 'amber',
  completed: 'blue',
  archived: 'slate',
}

export const PRIORITY_TONE = {
  low: 'slate',
  medium: 'amber',
  high: 'red',
}

export const PAGE_SIZE = 50
