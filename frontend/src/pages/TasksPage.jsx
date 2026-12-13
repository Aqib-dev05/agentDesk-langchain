import { ListTodo, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ConfirmDialog } from '../components/Modal.jsx'
import TaskItem from '../components/TaskItem.jsx'
import TaskModal from '../components/TaskModal.jsx'
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from '../components/ui.jsx'
import { useToast } from '../context/hooks.js'
import { useQuery } from '../hooks/useQuery.js'
import { api } from '../lib/api.js'
import { PAGE_SIZE, TASK_PRIORITIES, TASK_STATUSES } from '../lib/constants.js'

const STATUS_TABS = [{ value: '', label: 'All' }, ...TASK_STATUSES]

export default function TasksPage() {
  const toast = useToast()
  const [filters, setFilters] = useState({ status: '', priority: '', projectId: '' })
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [editing, setEditing] = useState(null) // task, or 'new'
  const [deleting, setDeleting] = useState(null)

  const { data: projects } = useQuery(() => api.projects.list({ limit: 100 }), 'projects')
  const { data: tasks, error, loading, reload, setData } = useQuery(
    () =>
      api.tasks.list({
        status: filters.status,
        priority: filters.priority,
        project_id: filters.projectId,
        limit,
      }),
    `${filters.status}|${filters.priority}|${filters.projectId}|${limit}`,
  )

  const projectById = useMemo(
    () => new Map((projects ?? []).map((project) => [project.id, project])),
    [projects],
  )

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (!needle || !tasks) return tasks
    return tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(needle) ||
        (task.description ?? '').toLowerCase().includes(needle),
    )
  }, [tasks, search])

  const setFilter = (name, value) => {
    setFilters((current) => ({ ...current, [name]: value }))
    setLimit(PAGE_SIZE)
  }

  async function toggle(task) {
    try {
      const updated = await api.tasks.update(task.id, {
        status: task.status === 'done' ? 'pending' : 'done',
      })
      setData((list) =>
        list
          .map((item) => (item.id === updated.id ? updated : item))
          .filter((item) => !filters.status || item.status === filters.status),
      )
    } catch (err) {
      toast.error(err.message)
    }
  }

  async function remove() {
    await api.tasks.remove(deleting.id)
    setData((list) => list.filter((item) => item.id !== deleting.id))
    toast.success('Task deleted.')
  }

  const filtered = Boolean(filters.status || filters.priority || filters.projectId || search.trim())

  return (
    <>
      <PageHeader
        title="Tasks"
        description="Everything on your plate, soonest due first."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            New task
          </Button>
        }
      />

      <div className="mb-5 space-y-3">
        <div
          role="tablist"
          aria-label="Filter by status"
          className="inline-flex max-w-full overflow-x-auto rounded-lg bg-slate-200/60 p-1 dark:bg-slate-800"
        >
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={filters.status === tab.value}
              onClick={() => setFilter('status', tab.value)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${
                filters.status === tab.value
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search loaded tasks"
              placeholder="Search tasks"
              className="pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select
            aria-label="Filter by priority"
            value={filters.priority}
            onChange={(event) => setFilter('priority', event.target.value)}
          >
            <option value="">Any priority</option>
            {TASK_PRIORITIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by project"
            value={filters.projectId}
            onChange={(event) => setFilter('projectId', event.target.value)}
          >
            <option value="">All projects</option>
            {(projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && !tasks ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !tasks ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-20" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title={filtered ? 'No tasks match these filters' : 'No tasks yet'}
          description={
            filtered
              ? 'Try clearing a filter or searching for something else.'
              : 'Add your first task, or ask the AI assistant to create one for you.'
          }
          action={
            !filtered && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="size-4" aria-hidden="true" />
                New task
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul
            className={`space-y-2.5 transition-opacity ${loading ? 'opacity-50' : ''}`}
            aria-label="Tasks"
            aria-busy={loading}
          >
            {visible.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                project={projectById.get(task.project_id)}
                onToggle={toggle}
                onEdit={setEditing}
                onDelete={setDeleting}
              />
            ))}
          </ul>
          {tasks.length >= limit && (
            <div className="mt-5 text-center">
              <Button variant="secondary" loading={loading} onClick={() => setLimit(limit + PAGE_SIZE)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      {editing && (
        <TaskModal
          task={editing === 'new' ? null : editing}
          projects={projects ?? []}
          defaultProjectId={filters.projectId}
          onClose={() => setEditing(null)}
          onSaved={(_task, created) => {
            toast.success(created ? 'Task created.' : 'Task updated.')
            reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${deleting.title}" will be permanently deleted.`}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
