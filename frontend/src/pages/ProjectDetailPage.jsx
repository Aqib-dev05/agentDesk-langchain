import { ArrowLeft, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ConfirmDialog } from '../components/Modal.jsx'
import ProjectModal from '../components/ProjectModal.jsx'
import TaskItem from '../components/TaskItem.jsx'
import TaskModal from '../components/TaskModal.jsx'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../components/ui.jsx'
import { useToast } from '../context/hooks.js'
import { useQuery } from '../hooks/useQuery.js'
import { api } from '../lib/api.js'
import { PROJECT_STATUSES, STATUS_TONE, labelFor } from '../lib/constants.js'

export default function ProjectDetailPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [editingProject, setEditingProject] = useState(false)
  const [deletingProject, setDeletingProject] = useState(false)
  const [editingTask, setEditingTask] = useState(null) // task, or 'new'
  const [deletingTask, setDeletingTask] = useState(null)

  const project = useQuery(() => api.projects.get(projectId), `project-${projectId}`)
  const tasks = useQuery(
    () => api.tasks.list({ project_id: projectId, limit: 100 }),
    `project-tasks-${projectId}`,
  )
  const { data: allProjects } = useQuery(() => api.projects.list({ limit: 100 }), 'projects')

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

  async function removeTask() {
    await api.tasks.remove(deletingTask.id)
    tasks.setData((list) => list.filter((item) => item.id !== deletingTask.id))
    toast.success('Task deleted.')
  }

  async function removeProject() {
    await api.projects.remove(projectId)
    toast.success('Project deleted. Its tasks were kept.')
    navigate('/projects', { replace: true })
  }

  if (project.error && !project.data) {
    const notFound = project.error.status === 404 || project.error.status === 422
    return (
      <div className="space-y-4">
        <BackLink />
        {notFound ? (
          <EmptyState
            icon={ListTodo}
            title="Project not found"
            description="It may have been deleted."
            action={
              <Link to="/projects">
                <Button>Back to projects</Button>
              </Link>
            }
          />
        ) : (
          <ErrorState error={project.error} onRetry={project.reload} />
        )}
      </div>
    )
  }

  if (!project.data) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24" />
        <Skeleton className="h-20" />
      </div>
    )
  }

  const current = project.data
  const list = tasks.data ?? []
  const doneCount = list.filter((task) => task.status === 'done').length
  const percent = list.length ? Math.round((doneCount / list.length) * 100) : 0

  return (
    <>
      <BackLink />

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="break-words text-2xl font-semibold tracking-tight">{current.name}</h1>
            <Badge tone={STATUS_TONE[current.status]}>
              {labelFor(PROJECT_STATUSES, current.status)}
            </Badge>
          </div>
          {current.description && (
            <p className="mt-2 max-w-2xl whitespace-pre-line break-words text-sm text-slate-600 dark:text-slate-400">
              {current.description}
            </p>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="secondary" onClick={() => setEditingProject(true)}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit
          </Button>
          <Button variant="secondary" onClick={() => setDeletingProject(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium">Progress</span>
          <span className="text-slate-500 dark:text-slate-400">
            {doneCount} of {list.length} done
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Project progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-emerald-500 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Tasks</h2>
        <Button size="sm" onClick={() => setEditingTask('new')}>
          <Plus className="size-4" aria-hidden="true" />
          Add task
        </Button>
      </div>

      {tasks.error && !tasks.data ? (
        <ErrorState error={tasks.error} onRetry={tasks.reload} />
      ) : !tasks.data ? (
        <Skeleton className="h-20" />
      ) : list.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No tasks in this project"
          description="Add a task to start making progress."
        />
      ) : (
        <ul className="space-y-2.5" aria-label="Project tasks">
          {list.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              onToggle={toggle}
              onEdit={setEditingTask}
              onDelete={setDeletingTask}
            />
          ))}
        </ul>
      )}

      {editingProject && (
        <ProjectModal
          project={current}
          onClose={() => setEditingProject(false)}
          onSaved={(saved) => {
            project.setData(saved)
            toast.success('Project updated.')
          }}
        />
      )}
      {deletingProject && (
        <ConfirmDialog
          title="Delete project?"
          message={`"${current.name}" will be deleted. Its tasks are kept but will no longer belong to a project.`}
          onConfirm={removeProject}
          onClose={() => setDeletingProject(false)}
        />
      )}
      {editingTask && (
        <TaskModal
          task={editingTask === 'new' ? null : editingTask}
          projects={allProjects ?? [current]}
          defaultProjectId={projectId}
          onClose={() => setEditingTask(null)}
          onSaved={(_task, created) => {
            toast.success(created ? 'Task created.' : 'Task updated.')
            tasks.reload()
          }}
        />
      )}
      {deletingTask && (
        <ConfirmDialog
          title="Delete task?"
          message={`"${deletingTask.title}" will be permanently deleted.`}
          onConfirm={removeTask}
          onClose={() => setDeletingTask(null)}
        />
      )}
    </>
  )
}

function BackLink() {
  return (
    <Link
      to="/projects"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Projects
    </Link>
  )
}
