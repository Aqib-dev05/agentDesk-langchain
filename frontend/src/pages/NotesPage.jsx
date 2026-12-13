import { Plus, Search, StickyNote, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import Modal, { ConfirmDialog } from '../components/Modal.jsx'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
} from '../components/ui.jsx'
import { useToast } from '../context/hooks.js'
import { useQuery } from '../hooks/useQuery.js'
import { api } from '../lib/api.js'
import { PAGE_SIZE } from '../lib/constants.js'
import { formatDate } from '../lib/format.js'

function NoteModal({ note, onClose, onSaved }) {
  const editing = Boolean(note)
  const [form, setForm] = useState({ title: note?.title ?? '', content: note?.content ?? '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    const payload = { title: form.title.trim(), content: form.content.trim() }
    if (!payload.title) return setError('Give the note a title.')
    if (!payload.content) return setError('The note is empty.')

    setBusy(true)
    setError('')
    try {
      const saved = editing
        ? await api.notes.update(note.id, payload)
        : await api.notes.create(payload)
      onSaved(saved, !editing)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit note' : 'New note'} onClose={onClose} size="lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Title">
          <Input value={form.title} onChange={set('title')} maxLength={200} placeholder="Title" />
        </Field>
        <Field label="Content">
          <Textarea
            rows={10}
            value={form.content}
            onChange={set('content')}
            placeholder="Write something…"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {editing ? 'Save changes' : 'Create note'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function NotesPage() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  // Wait for a pause in typing before querying the server.
  useEffect(() => {
    const timer = setTimeout(() => {
      setTerm(search.trim())
      setLimit(PAGE_SIZE)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const { data: notes, error, loading, reload, setData } = useQuery(
    () => api.notes.list({ search: term, limit }),
    `${term}|${limit}`,
  )

  async function remove() {
    await api.notes.remove(deleting.id)
    setData((list) => list.filter((note) => note.id !== deleting.id))
    toast.success('Note deleted.')
  }

  return (
    <>
      <PageHeader
        title="Notes"
        description="Capture ideas and information. The assistant can search them too."
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            New note
          </Button>
        }
      />

      <div className="relative mb-5 max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search notes"
          placeholder="Search notes"
          className="pl-9"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {error && !notes ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !notes ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-36" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          icon={StickyNote}
          title={term ? 'No notes match your search' : 'No notes yet'}
          description={
            term ? 'Try different keywords.' : 'Write your first note, or ask the assistant to save one.'
          }
          action={
            !term && (
              <Button onClick={() => setEditing('new')}>
                <Plus className="size-4" aria-hidden="true" />
                New note
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul
            className={`grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-50' : ''}`}
            aria-busy={loading}
          >
            {notes.map((note) => (
              <li key={note.id}>
                <Card className="group relative flex h-full flex-col p-4 transition hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-500/50">
                  <h2 className="break-words pr-8 font-semibold">
                    <button
                      type="button"
                      onClick={() => setEditing(note)}
                      className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-indigo-500"
                    >
                      {note.title}
                    </button>
                  </h2>
                  <p className="mt-1.5 line-clamp-5 flex-1 whitespace-pre-line break-words text-sm text-slate-500 dark:text-slate-400">
                    {note.content}
                  </p>
                  <p className="mt-3 text-xs text-slate-400">{formatDate(note.created_at)}</p>
                  <button
                    type="button"
                    onClick={() => setDeleting(note)}
                    aria-label={`Delete note: ${note.title}`}
                    className="absolute right-2.5 top-2.5 z-10 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </Card>
              </li>
            ))}
          </ul>
          {notes.length >= limit && (
            <div className="mt-5 text-center">
              <Button variant="secondary" loading={loading} onClick={() => setLimit(limit + PAGE_SIZE)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      {editing && (
        <NoteModal
          note={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(_note, created) => {
            toast.success(created ? 'Note created.' : 'Note updated.')
            reload()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete note?"
          message={`"${deleting.title}" will be permanently deleted.`}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
