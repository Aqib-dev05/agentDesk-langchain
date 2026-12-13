// The backend stores conversations but has no "list my conversations" endpoint,
// so the chat page remembers thread ids (and a title) in localStorage, per user.

const keyFor = (userId) => `agentdesk.threads.${userId}`

export function loadThreads(userId) {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(userId)))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist(userId, threads) {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(threads.slice(0, 50)))
  } catch {
    // Not persisted; the conversation still works for this visit.
  }
}

export function addThread(userId, thread) {
  const threads = [thread, ...loadThreads(userId).filter((item) => item.id !== thread.id)]
  persist(userId, threads)
  return threads
}

export function clearThreads(userId) {
  try {
    localStorage.removeItem(keyFor(userId))
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}

export function removeThread(userId, threadId) {
  const threads = loadThreads(userId).filter((item) => item.id !== threadId)
  persist(userId, threads)
  return threads
}
