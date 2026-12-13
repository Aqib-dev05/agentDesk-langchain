import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../components/Modal.jsx'
import ProjectModal from '../components/ProjectModal.jsx'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from '../components/ui.jsx'
import { useToast } from '../context/hooks.js'
import { useQuery } from '../hooks/useQuery.js'
import { api } from '../lib/api.js'
import { PROJECT_STATUSES, STATUS_TONE, labelFor } from '../lib/constants.js'
import { formatDate } from '../lib/format.js'

const TABS = [{ value: '', label: 'All' }, ...PROJECT_STATUSES]

export default function ProjectsPage() {
  const toast = useToast()
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const { data: projects, error, loading, reload, setData } = useQuery(
    () => api.projects.list({ status, limit: 100 }),
    status,
  )

  async function remove() {
    await api.projects.remove(deleting.id)
    setData((list) => list.filter((project) => project.id !== deleting.id))
    toast.success('Project deleted. Its tasks were kept.')
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Group related tasks and keep track of progress."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            New project
          </Button>
        }
      />

      <div
        role="tablist"
        aria-label="Filter by status"
        className="mb-5 inline-flex max-w-full overflow-x-auto rounded-lg bg-slate-200/60 p-1 dark:bg-slate-800"
      >
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            onClick={() => setStatus(tab.value)}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition ${
              status === tab.value
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && !projects ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !projects ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-32" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={status ? 'No projects with this status' : 'No projects yet'}
          description="Projects help you group related tasks together."
          action={
            !status && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="size-4" aria-hidden="true" />
                New project
              </Button>
            )
          }
        />
      ) : (
        <ul
          className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-50' : ''}`}
          aria-busy={loading}
        >
          {projects.map((project) => (
            <li key={project.id}>
              <Card className="group relative flex h-full flex-col p-4 transition hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-500/50">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words font-semibold">
                    <Link
                      to={`/projects/${project.id}`}
                      className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-indigo-500"
                    >
                      {project.name}
                    </Link>
                  </h2>
                  <div className="relative z-10 -mr-1.5 -mt-1.5 flex shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditing(project)}
                      aria-label={`Edit project: ${project.name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(project)}
                      aria-label={`Delete project: ${project.name}`}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 line-clamp-3 flex-1 break-words text-sm text-slate-500 dark:text-slate-400">
                  {project.description || 'No description.'}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <Badge tone={STATUS_TONE[project.status]}>
                    {labelFor(PROJECT_STATUSES, project.status)}
                  </Badge>
                  <span className="text-xs text-slate-400">
                    Created {formatDate(project.created_at)}
                  </span>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ProjectModal
          project={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(_project, created) => {
            toast.success(created ? 'Project created.' : 'Project updated.')
            reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete project?"
          message={`"${deleting.name}" will be deleted. Its tasks are kept but will no longer belong to a project.`}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
