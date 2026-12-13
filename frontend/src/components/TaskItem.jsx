import { Calendar, Circle, CircleCheck, CircleDot, Folder, Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { PRIORITY_TONE, TASK_PRIORITIES, TASK_STATUSES, labelFor } from '../lib/constants.js'
import { formatDue, isOverdue } from '../lib/format.js'
import { Badge } from './ui.jsx'

const STATUS_ICON = {
  pending: { icon: Circle, tone: 'text-slate-400 hover:text-indigo-500' },
  in_progress: { icon: CircleDot, tone: 'text-blue-500 hover:text-emerald-500' },
  done: { icon: CircleCheck, tone: 'text-emerald-500 hover:text-slate-400' },
}

export default function TaskItem({ task, project, onToggle, onEdit, onDelete }) {
  const { icon: StatusIcon, tone } = STATUS_ICON[task.status] ?? STATUS_ICON.pending
  const done = task.status === 'done'
  const overdue = isOverdue(task)

  return (
    <li className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <button
        type="button"
        onClick={() => onToggle(task)}
        role="checkbox"
        aria-checked={done}
        aria-label={`${done ? 'Reopen' : 'Complete'} task: ${task.title}`}
        className={`mt-0.5 shrink-0 rounded-full transition ${tone}`}
      >
        <StatusIcon className="size-5" aria-hidden="true" />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`break-words font-medium ${
            done ? 'text-slate-400 line-through dark:text-slate-500' : ''
          }`}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="mt-0.5 line-clamp-2 break-words text-sm text-slate-500 dark:text-slate-400">
            {task.description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {task.status === 'in_progress' && (
            <Badge tone="blue">{labelFor(TASK_STATUSES, task.status)}</Badge>
          )}
          <Badge tone={PRIORITY_TONE[task.priority]}>
            {labelFor(TASK_PRIORITIES, task.priority)}
          </Badge>
          {task.due_at && (
            <Badge tone={overdue ? 'red' : 'slate'}>
              <Calendar className="size-3" aria-hidden="true" />
              {overdue ? 'Overdue · ' : ''}
              {formatDue(task.due_at)}
            </Badge>
          )}
          {project && (
            <Link
              to={`/projects/${project.id}`}
              className="inline-flex max-w-[12rem] items-center gap-1 truncate text-xs text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300"
            >
              <Folder className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{project.name}</span>
            </Link>
          )}
        </div>
      </div>

      {(onEdit || onDelete) && (
        <div className="flex shrink-0 gap-0.5">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              aria-label={`Edit task: ${task.title}`}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(task)}
              aria-label={`Delete task: ${task.title}`}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </li>
  )
}
