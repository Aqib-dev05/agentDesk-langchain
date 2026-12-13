import { ArrowRight, Bot, Folder, Send, StickyNote } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import TaskItem from '../components/TaskItem.jsx'
import { Badge, Card, ErrorState, Skeleton } from '../components/ui.jsx'
import { useAuth, useToast } from '../context/hooks.js'
import { useQuery } from '../hooks/useQuery.js'
import { api } from '../lib/api.js'
import { PROJECT_STATUSES, STATUS_TONE, labelFor } from '../lib/constants.js'
import { formatDate, greeting, isOverdue, truncate } from '../lib/format.js'

const SUGGESTIONS = [
  'What should I focus on today?',
  'Create a task to review my notes tomorrow',
  'Summarize my open tasks',
]

function Stat({ label, value, tone }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${tone}`}>{value}</p>
    </Card>
  )
}

function SectionHeader({ title, to, linkLabel }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Link
        to={to}
        className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
      >
        {linkLabel}
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [prompt, setPrompt] = useState('')

  const tasks = useQuery(() => api.tasks.list({ limit: 100 }), 'dashboard-tasks')
  const projects = useQuery(() => api.projects.list({ limit: 100 }), 'projects')
  const notes = useQuery(() => api.notes.list({ limit: 3 }), 'dashboard-notes')

  const stats = useMemo(() => {
    const list = tasks.data ?? []
    return {
      todo: list.filter((task) => task.status === 'pending').length,
      doing: list.filter((task) => task.status === 'in_progress').length,
      done: list.filter((task) => task.status === 'done').length,
      overdue: list.filter(isOverdue).length,
      capped: list.length >= 100,
    }
  }, [tasks.data])

  const upNext = useMemo(
    () => (tasks.data ?? []).filter((task) => task.status !== 'done').slice(0, 5),
    [tasks.data],
  )
  const projectById = useMemo(
    () => new Map((projects.data ?? []).map((project) => [project.id, project])),
    [projects.data],
  )
  const activeProjects = (projects.data ?? []).filter((project) => project.status === 'active')

  async function toggle(task) {
    try {
      const updated = await api.tasks.update(task.id, {
        status: task.status === 'done' ? 'pending' : 'done',
      })
      tasks.setData((list) => list.map((item) => (item.id === updated.id ? updated : item)))
    } catch (err) {
      toast.error(err.message)
    }
  }

  function ask(text) {
    const message = text.trim()
    if (message) navigate('/assistant', { state: { prompt: message } })
  }

  const suffix = stats.capped ? '+' : ''

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {greeting()}, {user.display_name.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Here is where things stand today.
        </p>
      </div>

      <Card className="mb-6 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-5 dark:border-indigo-500/30 dark:from-indigo-500/10 dark:to-slate-900">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="rounded-lg bg-indigo-600 p-1.5 text-white">
            <Bot className="size-4" aria-hidden="true" />
          </span>
          <h2 className="font-semibold">Ask your assistant</h2>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            ask(prompt)
          }}
          className="flex gap-2"
        >
          <input
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={4000}
            aria-label="Message for the assistant"
            placeholder="e.g. Add a task to call the dentist on Friday"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!prompt.trim()}
            aria-label="Send to assistant"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => ask(suggestion)}
              className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </Card>

      {tasks.error && !tasks.data ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : (
        <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {!tasks.data ? (
            [0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-24" />)
          ) : (
            <>
              <Stat label="To do" value={`${stats.todo}${suffix}`} tone="text-slate-900 dark:text-white" />
              <Stat label="In progress" value={`${stats.doing}${suffix}`} tone="text-blue-600 dark:text-blue-400" />
              <Stat label="Done" value={`${stats.done}${suffix}`} tone="text-emerald-600 dark:text-emerald-400" />
              <Stat
                label="Overdue"
                value={`${stats.overdue}${suffix}`}
                tone={stats.overdue ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}
              />
            </>
          )}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Up next</h2>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              All tasks
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          {!tasks.data ? (
            <Skeleton className="h-20" />
          ) : upNext.length === 0 ? (
            <Card className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Nothing pending. Enjoy the calm, or add a task from the{' '}
              <Link to="/tasks" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
                Tasks page
              </Link>
              .
            </Card>
          ) : (
            <ul className="space-y-2.5">
              {upNext.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  project={projectById.get(task.project_id)}
                  onToggle={toggle}
                />
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-8 lg:col-span-2">
          <section>
            <SectionHeader title="Projects" to="/projects" linkLabel="All projects" />
            {!projects.data ? (
              <Skeleton className="h-20" />
            ) : activeProjects.length === 0 ? (
              <Card className="p-5 text-sm text-slate-500 dark:text-slate-400">No active projects.</Card>
            ) : (
              <ul className="space-y-2">
                {activeProjects.slice(0, 4).map((project) => (
                  <li key={project.id}>
                    <Link
                      to={`/projects/${project.id}`}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                    >
                      <Folder className="size-4 shrink-0 text-indigo-500" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate font-medium">{project.name}</span>
                      <Badge tone={STATUS_TONE[project.status]}>
                        {labelFor(PROJECT_STATUSES, project.status)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <SectionHeader title="Recent notes" to="/notes" linkLabel="All notes" />
            {!notes.data ? (
              <Skeleton className="h-20" />
            ) : notes.data.length === 0 ? (
              <Card className="p-5 text-sm text-slate-500 dark:text-slate-400">No notes yet.</Card>
            ) : (
              <ul className="space-y-2">
                {notes.data.map((note) => (
                  <li key={note.id}>
                    <Link
                      to="/notes"
                      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                    >
                      <StickyNote className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{note.title}</span>
                        <span className="block truncate text-slate-500 dark:text-slate-400">
                          {truncate(note.content.replace(/\s+/g, ' '), 70)}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-slate-400">{formatDate(note.created_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
