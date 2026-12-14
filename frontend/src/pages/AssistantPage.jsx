import {
  AlertCircle,
  Bot,
  MessageSquare,
  PanelLeft,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import { useLocation } from 'react-router'
import { ConfirmDialog } from '../components/Modal.jsx'
import { Button, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/hooks.js'
import { api } from '../lib/api.js'
import { truncate } from '../lib/format.js'
import { addThread, loadThreads, removeThread } from '../lib/threads.js'

const STARTERS = [
  'What should I focus on today?',
  'Add a task to review my notes tomorrow at 10am',
  'Show my high priority tasks',
  'Create a project called "Side project" and add a first task',
]

const MARKDOWN = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  h1: ({ children }) => <h3 className="mb-1.5 mt-3 text-base font-semibold first:mt-0">{children}</h3>,
  h2: ({ children }) => <h3 className="mb-1.5 mt-3 text-base font-semibold first:mt-0">{children}</h3>,
  h3: ({ children }) => <h3 className="mb-1.5 mt-3 text-sm font-semibold first:mt-0">{children}</h3>,
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-indigo-600 underline dark:text-indigo-400"
    >
      {children}
    </a>
  ),
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100 [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[0.85em] dark:bg-slate-700">
      {children}
    </code>
  ),
}

let messageCounter = 0
const withKey = (message) => ({ ...message, key: `m${messageCounter++}` })

function ThreadList({ threads, activeId, onSelect, onNew, onDelete }) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <Button onClick={onNew} variant="secondary" className="w-full">
          <Plus className="size-4" aria-hidden="true" />
          New conversation
        </Button>
      </div>
      <nav aria-label="Conversations" className="flex-1 overflow-y-auto px-2 pb-3">
        {threads.length === 0 ? (
          <p className="px-3 py-4 text-sm text-slate-500 dark:text-slate-400">
            Your conversations will show up here.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {threads.map((thread) => (
              <li key={thread.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onSelect(thread.id)}
                  aria-current={thread.id === activeId ? 'true' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-lg py-2 pl-3 pr-9 text-left text-sm transition ${
                    thread.id === activeId
                      ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="size-4 shrink-0 opacity-60" aria-hidden="true" />
                  <span className="truncate">{thread.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(thread)}
                  aria-label={`Delete conversation: ${thread.title}`}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
    </div>
  )
}

function Message({ message }) {
  const mine = message.role === 'user'
  return (
    <div className={`flex gap-3 ${mine ? 'flex-row-reverse' : ''}`}>
      <div
        aria-hidden="true"
        className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
          mine
            ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
            : 'bg-indigo-600 text-white'
        }`}
      >
        {mine ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>
      <div
        className={`max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          mine
            ? 'whitespace-pre-wrap bg-indigo-600 text-white'
            : 'border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
        }`}
      >
        <span className="sr-only">{mine ? 'You said: ' : 'Assistant said: '}</span>
        {mine ? message.content : <Markdown components={MARKDOWN}>{message.content}</Markdown>}
      </div>
    </div>
  )
}

export default function AssistantPage() {
  const { user } = useAuth()
  const location = useLocation()

  const [threads, setThreads] = useState(() => loadThreads(user.id))
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState(() => location.state?.prompt ?? '')
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [failedMessage, setFailedMessage] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [deleting, setDeleting] = useState(null)

  const ticket = useRef(0) // invalidates responses for a conversation the user left
  const endRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending, loadingHistory])

  const resize = useCallback(() => {
    const element = inputRef.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, 168)}px`
  }, [])

  // A prompt handed over from the dashboard is prefilled, so size the box for it.
  useEffect(resize, [resize])

  const selectThread = useCallback(async (id) => {
    const mine = ++ticket.current
    setDrawer(false)
    setActiveId(id)
    setMessages([])
    setError('')
    setFailedMessage('')
    if (!id) return

    setLoadingHistory(true)
    try {
      const history = await api.agent.thread(id)
      if (mine === ticket.current) setMessages(history.messages.map(withKey))
    } catch (err) {
      if (mine !== ticket.current) return
      if (err.status === 404) {
        // The conversation no longer exists on the server.
        setThreads(removeThread(user.id, id))
        setActiveId(null)
      } else {
        setError(err.message)
      }
    } finally {
      if (mine === ticket.current) setLoadingHistory(false)
    }
  }, [user.id])

  async function send(text, { retry = false } = {}) {
    const message = text.trim()
    if (!message || sending) return

    const mine = ticket.current
    setError('')
    setFailedMessage('')
    if (!retry) {
      setMessages((current) => [...current, withKey({ role: 'user', content: message })])
      setInput('')
      requestAnimationFrame(resize)
    }
    setSending(true)

    try {
      const reply = await api.agent.chat(message, activeId)
      setThreads(
        addThread(user.id, {
          id: reply.thread_id,
          title: threads.find((thread) => thread.id === reply.thread_id)?.title ?? truncate(message, 48),
        }),
      )
      if (mine === ticket.current) {
        setActiveId(reply.thread_id)
        setMessages((current) => [
          ...current,
          withKey({ role: 'assistant', content: reply.reply }),
        ])
      }
    } catch (err) {
      if (mine === ticket.current) {
        setError(err.message)
        setFailedMessage(message)
      }
    } finally {
      setSending(false)
    }
  }

  async function deleteThread() {
    await api.agent.deleteThread(deleting.id)
    setThreads(removeThread(user.id, deleting.id))
    if (deleting.id === activeId) selectThread(null)
  }

  const empty = messages.length === 0 && !loadingHistory

  return (
    <div className="flex h-[calc(100dvh-3.6rem)] md:h-dvh">
      {/* Conversation list (desktop) */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <ThreadList
          threads={threads}
          activeId={activeId}
          onSelect={selectThread}
          onNew={() => selectThread(null)}
          onDelete={setDeleting}
        />
      </aside>

      {/* Conversation list (mobile/tablet drawer) */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-slate-900/50"
            onClick={() => setDrawer(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Conversations"
            className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-in bg-white shadow-xl dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setDrawer(false)}
              aria-label="Close conversations"
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <div className="pt-10">
              <ThreadList
                threads={threads}
                activeId={activeId}
                onSelect={selectThread}
                onNew={() => selectThread(null)}
                onDelete={setDeleting}
              />
            </div>
          </aside>
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col" aria-label="Chat with the assistant">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label="Show conversations"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
          >
            <PanelLeft className="size-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 font-semibold">
              <Sparkles className="size-4 text-indigo-500" aria-hidden="true" />
              AI Assistant
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Manage tasks, projects and notes in plain language.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => selectThread(null)}>
            <Plus className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">New chat</span>
          </Button>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-5">
            {loadingHistory && <Spinner label="Loading conversation" />}

            {empty && (
              <div className="flex flex-col items-center pt-10 text-center">
                <div className="mb-4 rounded-2xl bg-indigo-600 p-3 text-white shadow-lg shadow-indigo-600/20">
                  <Bot className="size-8" aria-hidden="true" />
                </div>
                <h2 className="text-xl font-semibold">How can I help, {user.display_name.split(' ')[0]}?</h2>
                <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  I can create, update and delete your tasks, projects and notes, and remember
                  things you tell me. I&apos;ll check with you before any bigger clean-up.
                </p>
                <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => send(starter)}
                      disabled={sending}
                      className="rounded-xl border border-slate-200 bg-white p-3 text-left text-sm text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-slate-800"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <Message key={message.key} message={message} />
            ))}

            {sending && (
              <div className="flex gap-3" role="status" aria-label="Assistant is typing">
                <div
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white"
                >
                  <Bot className="size-4" />
                </div>
                <div className="flex items-center gap-1 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      aria-hidden="true"
                      className="size-1.5 animate-bounce rounded-full bg-slate-400"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">{error}</span>
                {failedMessage && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => send(failedMessage, { retry: true })}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    Retry
                  </Button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>
        </div>

        <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              send(input)
            }}
            className="mx-auto flex max-w-3xl items-end gap-2"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              maxLength={4000}
              aria-label="Message"
              placeholder="Message the assistant"
              onChange={(event) => {
                setInput(event.target.value)
                resize()
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  send(input)
                }
              }}
              className="max-h-42 min-h-10 flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:placeholder:text-slate-500"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="size-10 rounded-xl"
            >
              <Send className="size-4" aria-hidden="true" />
            </Button>
          </form>
          <p className="mx-auto mt-1.5 max-w-3xl text-center text-xs text-slate-400">
            Enter to send, Shift+Enter for a new line. The assistant can make mistakes; check
            important changes.
          </p>
        </div>
      </section>

      {deleting && (
        <ConfirmDialog
          title="Delete conversation?"
          message={`"${deleting.title}" and its messages will be permanently deleted.`}
          onConfirm={deleteThread}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
