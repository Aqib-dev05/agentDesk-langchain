import { useState } from 'react'
import { api } from '../lib/api.js'
import { TASK_PRIORITIES, TASK_STATUSES } from '../lib/constants.js'
import { fromLocalInput, toLocalInput } from '../lib/format.js'
import Modal from './Modal.jsx'
import { Button, Field, FormError, Input, Select, Textarea } from './ui.jsx'

/**
 * Create (task = null) or edit a task.
 * `onSaved` runs after the server accepted the change; the modal then closes.
 */
export default function TaskModal({ task, projects = [], defaultProjectId = '', onClose, onSaved }) {
  const editing = Boolean(task)
  const [form, setForm] = useState({
    title: task?.title ?? '',
    description: task?.description ?? '',
    projectId: task?.project_id ?? defaultProjectId,
    priority: task?.priority ?? 'medium',
    status: task?.status ?? 'pending',
    due: toLocalInput(task?.due_at),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return setError('Give the task a title.')

    const payload = {
      title,
      description: form.description.trim() || null,
      project_id: form.projectId || null,
      priority: form.priority,
      due_at: fromLocalInput(form.due),
    }

    setBusy(true)
    setError('')
    try {
      const saved = editing
        ? await api.tasks.update(task.id, { ...payload, status: form.status })
        : await api.tasks.create(payload)
      onSaved(saved, !editing)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Title">
          <Input
            value={form.title}
            onChange={set('title')}
            maxLength={200}
            placeholder="What needs doing?"
            required
          />
        </Field>
        <Field label="Description" hint="Optional">
          <Textarea
            rows={3}
            value={form.description}
            onChange={set('description')}
            placeholder="Add details, links, or context"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Priority">
            <Select value={form.priority} onChange={set('priority')}>
              {TASK_PRIORITIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          {editing && (
            <Field label="Status">
              <Select value={form.status} onChange={set('status')}>
                {TASK_STATUSES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Project">
            <Select value={form.projectId} onChange={set('projectId')}>
              <option value="">No project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due">
            <Input type="datetime-local" value={form.due} onChange={set('due')} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {editing ? 'Save changes' : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
