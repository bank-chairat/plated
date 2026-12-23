// Remembers who last logged in *on this device* so the login screen can
// offer a quick "Continue as [Name]" chip instead of a blank form — same
// pattern as Gmail's account chooser. Deliberately stores nothing
// sensitive: no password, no session token, just enough to render an
// avatar + prefill the email field. This is NOT an active session — the
// person still has to enter their password; it only saves them from
// having to type their email too.
export type RememberedUser = {
  name: string | null
  email: string
  image: string | null
}

const STORAGE_KEY = 'plated:last-user'

export function getRememberedUser(): RememberedUser | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.email !== 'string') return null
    return parsed as RememberedUser
  } catch {
    return null
  }
}

export function setRememberedUser(user: RememberedUser) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  } catch {
    // Private browsing / storage disabled — fine to silently skip, this
    // is a convenience feature, not something the login flow depends on.
  }
}

export function clearRememberedUser() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
