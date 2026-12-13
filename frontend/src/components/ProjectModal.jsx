import { useState } from 'react'
import { api } from '../lib/api.js'
import { PROJECT_STATUSES } from '../lib/constants.js'
import Modal from './Modal.jsx'
import { Button, Field, FormError, Input, Select, Textarea } from './ui.jsx'

/** Create (project = null) or edit a project. */
export default function ProjectModal({ project, onClose, onSaved }) {
  const editing = Boolean(project)
  const [form, setForm] = useState({
    name: project?.name ?? '',
    description: project?.description ?? '',
    status: project?.status ?? 'active',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) return setError('Give the project a name.')

    const payload = { name, description: form.description.trim() || null }
    setBusy(true)
    setError('')
    try {
      const saved = editing
        ? await api.projects.update(project.id, { ...payload, status: form.status })
        : await api.projects.create(payload)
      onSaved(saved, !editing)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Name">
          <Input
            value={form.name}
            onChange={set('name')}
            maxLength={150}
            placeholder="e.g. Website redesign"
            required
          />
        </Field>
        <Field label="Description" hint="Optional">
          <Textarea
            rows={3}
            value={form.description}
            onChange={set('description')}
            placeholder="What is this project about?"
          />
        </Field>
        {editing && (
          <Field label="Status">
            <Select value={form.status} onChange={set('status')}>
              {PROJECT_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {editing ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
