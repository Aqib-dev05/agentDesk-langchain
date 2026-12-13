import { Bot, CheckSquare, Eye, EyeOff, StickyNote } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import Logo from '../components/Logo.jsx'
import { Button, Field, FormError, Input } from '../components/ui.jsx'
import { useAuth, useToast } from '../context/hooks.js'

const HIGHLIGHTS = [
  { icon: Bot, text: 'Ask the assistant to create and update your work in plain language.' },
  { icon: CheckSquare, text: 'Tasks and projects, organised and always in reach.' },
  { icon: StickyNote, text: 'Notes the assistant can search and remember for you.' },
]

function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-indigo-600 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 size-96 rounded-full bg-indigo-500/60 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 -left-16 size-96 rounded-full bg-violet-500/50 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <Logo className="size-9 rounded-lg ring-1 ring-white/30" />
          <span className="text-xl font-semibold tracking-tight">AgentDesk</span>
        </div>
        <div className="relative">
          <h2 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">
            Your personal AI-powered productivity assistant.
          </h2>
          <ul className="mt-8 max-w-md space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-indigo-50">
                <span className="mt-0.5 rounded-lg bg-white/15 p-1.5">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="text-sm leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-indigo-200">Built with FastAPI, LangChain and React.</p>
      </div>

      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <Logo />
            <span className="text-lg font-semibold tracking-tight">AgentDesk</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</p>
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ show, onToggle, ...props }) {
  return (
    <div className="relative">
      <Input type={show ? 'text' : 'password'} className="pr-10" {...props} />
      <button
        type="button"
        onClick={onToggle}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        {show ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

export function LoginPage() {
  const { login } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(form.email.trim(), form.password)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue to your workspace."
      footer={
        <>
          New to AgentDesk?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={set('email')}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Password">
          <PasswordInput
            show={show}
            onToggle={() => setShow((value) => !value)}
            autoComplete="current-password"
            required
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        <Button
          type="submit"
          loading={busy}
          disabled={!form.email.trim() || !form.password}
          className="w-full"
        >
          Sign in
        </Button>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { register } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' })
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (event) => setForm((current) => ({ ...current, [name]: event.target.value }))

  const passwordError =
    form.password && form.password.length < 8 ? 'Use at least 8 characters.' : ''
  const confirmError =
    form.confirm && form.confirm !== form.password ? 'Passwords do not match.' : ''
  const valid =
    form.displayName.trim() &&
    form.email.trim() &&
    form.password.length >= 8 &&
    form.password.length <= 128 &&
    form.confirm === form.password

  async function submit(event) {
    event.preventDefault()
    if (!valid) return
    setError('')
    setBusy(true)
    try {
      await register({
        email: form.email.trim(),
        password: form.password,
        displayName: form.displayName.trim(),
      })
      toast.success('Account created. Welcome to AgentDesk!')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Get set up in under a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <Field label="Name">
          <Input
            autoComplete="name"
            required
            maxLength={100}
            value={form.displayName}
            onChange={set('displayName')}
            placeholder="Your name"
          />
        </Field>
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={set('email')}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Password" error={passwordError} hint="At least 8 characters.">
          <PasswordInput
            show={show}
            onToggle={() => setShow((value) => !value)}
            autoComplete="new-password"
            required
            maxLength={128}
            invalid={Boolean(passwordError)}
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        <Field label="Confirm password" error={confirmError}>
          <Input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            maxLength={128}
            invalid={Boolean(confirmError)}
            value={form.confirm}
            onChange={set('confirm')}
          />
        </Field>
        <Button type="submit" loading={busy} disabled={!valid} className="w-full">
          Create account
        </Button>
      </form>
    </AuthShell>
  )
}
