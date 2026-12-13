import { useState } from 'react'
import Modal from '../components/Modal.jsx'
import { Button, Card, Field, FormError, Input, PageHeader } from '../components/ui.jsx'
import { useAuth, useToast } from '../context/hooks.js'
import { api } from '../lib/api.js'
import { clearThreads } from '../lib/threads.js'

function Section({ title, description, children }) {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </Card>
  )
}

function ProfileForm() {
  const { user, updateProfile } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(user.display_name)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const changed = name.trim() !== user.display_name

  async function submit(event) {
    event.preventDefault()
    if (!name.trim()) return setError('Name cannot be empty.')
    setBusy(true)
    setError('')
    try {
      await updateProfile(name.trim())
      toast.success('Profile updated.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Name">
        <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
      </Field>
      <Field label="Email" hint="Your email is used to sign in and can't be changed.">
        <Input value={user.email} readOnly disabled />
      </Field>
      <Button type="submit" loading={busy} disabled={!changed}>
        Save changes
      </Button>
    </form>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))
  const nextError = form.next && form.next.length < 8 ? 'Use at least 8 characters.' : ''
  const confirmError = form.confirm && form.confirm !== form.next ? 'Passwords do not match.' : ''
  const valid = form.current && form.next.length >= 8 && form.confirm === form.next

  async function submit(event) {
    event.preventDefault()
    if (!valid) return
    setBusy(true)
    setError('')
    try {
      await api.users.changePassword(form.current, form.next)
      setForm({ current: '', next: '', confirm: '' })
      toast.success('Password changed. Other devices were signed out.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <FormError message={error} />
      <Field label="Current password">
        <Input
          type="password"
          autoComplete="current-password"
          maxLength={128}
          value={form.current}
          onChange={set('current')}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" error={nextError}>
          <Input
            type="password"
            autoComplete="new-password"
            maxLength={128}
            invalid={Boolean(nextError)}
            value={form.next}
            onChange={set('next')}
          />
        </Field>
        <Field label="Confirm new password" error={confirmError}>
          <Input
            type="password"
            autoComplete="new-password"
            maxLength={128}
            invalid={Boolean(confirmError)}
            value={form.confirm}
            onChange={set('confirm')}
          />
        </Field>
      </div>
      <Button type="submit" loading={busy} disabled={!valid}>
        Change password
      </Button>
    </form>
  )
}

function DeleteAccountModal({ onClose }) {
  const { user, deleteAccount } = useAuth()
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const matches = typed.trim().toLowerCase() === user.email.toLowerCase()

  async function submit(event) {
    event.preventDefault()
    if (!matches) return
    setBusy(true)
    setError('')
    try {
      clearThreads(user.id)
      await deleteAccount()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Delete your account?" onClose={onClose} size="sm">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          This permanently deletes your account and all of your projects, tasks and notes. It
          cannot be undone.
        </p>
        <FormError message={error} />
        <Field label={`Type ${user.email} to confirm`}>
          <Input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            placeholder={user.email}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" loading={busy} disabled={!matches}>
            Delete account
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function ProfilePage() {
  const { logout } = useAuth()
  const toast = useToast()
  const [deleting, setDeleting] = useState(false)

  async function signOutEverywhere() {
    await logout()
    toast.info('Signed out of all devices.')
  }

  return (
    <>
      <PageHeader title="Profile" description="Manage your account and security." />
      <div className="max-w-2xl space-y-6">
        <Section title="Account">
          <ProfileForm />
        </Section>
        <Section
          title="Password"
          description="Changing your password signs you out of every other device."
        >
          <PasswordForm />
        </Section>
        <Section title="Sessions" description="Sign out of AgentDesk on every device, including this one.">
          <Button variant="secondary" onClick={signOutEverywhere}>
            Sign out everywhere
          </Button>
        </Section>
        <Card className="border-red-200 p-5 dark:border-red-900/60">
          <h2 className="text-base font-semibold text-red-700 dark:text-red-400">Danger zone</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Permanently delete your account and everything in it.
          </p>
          <Button variant="danger" className="mt-4" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Card>
      </div>
      {deleting && <DeleteAccountModal onClose={() => setDeleting(false)} />}
    </>
  )
}
