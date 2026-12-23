'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'

const navItems = [
  { href: '/discover', label: 'discover' },
  { href: '/explore', label: 'explore' },
  { href: '/groceries', label: 'groceries' },
  { href: '/saved', label: 'saved' },
  { href: '/profile', label: 'you', matchPrefix: '/profile' },
]

export default function BottomNav() {
  const pathname = usePathname()
  const [userId, setUserId] = useState<string | null>(null)
  const [hasUnread, setHasUnread] = useState(false)
  // Separate from `hasUnread` above (which is the Profile tab's
  // notifications dot) — this one answers "is there new activity in
  // any club I've joined," aggregated the same way the swap FAB's own
  // dot is in explore-category-grid.tsx. Fetched independently here
  // rather than relying on that component's data, since BottomNav is
  // visible on every page, not just Explore.
  const [hasClubUnread, setHasClubUnread] = useState(false)
  // Discover's card is a full-bleed photo on a black background — the nav
  // switches to a dark theme there so it blends with the page instead of
  // sitting as a stark white pill on top of it. Every other page keeps the
  // normal light theme.
  //
  // Explore's category view gets the same dark-card treatment, but it's
  // client-side state (activeTag), not a real route change — pathname
  // stays '/explore' the whole time, so it can't be detected the same
  // way. That component dispatches a 'nav-theme' event instead when it
  // enters/leaves that state.
  const [forceDark, setForceDark] = useState(false)
  const isDark = forceDark

  // Hides the nav entirely — the category swipe view and the club page
  // both need this. Previously this used a document.body attribute +
  // CSS selector (matching the mechanism recipe-swipe-deck.tsx uses
  // for its own expanded-card state), but that wasn't taking effect
  // reliably. Switched to the same event+state approach as forceDark
  // above, since that one is proven to work end-to-end. Deliberately
  // NOT reset on pathname change the way forceDark is — every
  // component that dispatches nav-hidden:true also cleans up with
  // nav-hidden:false on unmount, and BottomNav lives in the persistent
  // layout (see app/(app)/layout.tsx) rather than remounting per route,
  // so a pathname-based reset here would risk racing against a child
  // page's own mount-time dispatch instead of just trusting cleanup.
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    setForceDark(false)
  }, [pathname])

  useEffect(() => {
    function handleThemeChange(e: Event) {
      setForceDark(Boolean((e as CustomEvent<boolean>).detail))
    }
    window.addEventListener('nav-theme', handleThemeChange)
    return () => window.removeEventListener('nav-theme', handleThemeChange)
  }, [])

  useEffect(() => {
    function handleVisibilityChange(e: Event) {
      setHidden(Boolean((e as CustomEvent<boolean>).detail))
    }
    window.addEventListener('nav-hidden', handleVisibilityChange)
    return () => window.removeEventListener('nav-hidden', handleVisibilityChange)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      setUserId(user?.id ?? null)
      if (!user) return
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('read', false)
      setHasUnread(Boolean(count && count > 0))

      const { data: memberships, error } = await supabase
        .from('club_members')
        .select('last_seen_at, clubs(last_activity_at)')
        .eq('user_id', user.id)
        .eq('status', 'accepted')
      if (error) {
        console.error('Failed to check club activity:', error)
        return
      }
      const anyClubUnread = (memberships ?? []).some((row) => {
        const club = row.clubs as unknown as { last_activity_at: string } | null
        return club && club.last_activity_at > row.last_seen_at
      })
      setHasClubUnread(anyClubUnread)
    })
  }, [pathname])

  // Just words on the page. The soft fade keeps them readable while a list scrolls behind.
  return (
    <nav
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg px-[1.125rem] pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 transition-all duration-300 [[data-card-expanded]_&]:translate-y-24 [[data-card-expanded]_&]:opacity-0 ${hidden ? 'translate-y-24 opacity-0' : ''} ${isDark ? '' : 'bg-gradient-to-t from-background from-70% to-transparent'}`}
    >
      <ul className={`flex items-center justify-between ${hidden ? '' : 'pointer-events-auto [[data-card-expanded]_&]:pointer-events-none'}`}>
        {navItems.map(({ href, label, matchPrefix }) => {
          const resolvedHref = href === '/profile' && userId ? `/profile/${userId}` : href
          const active = matchPrefix ? pathname.startsWith(matchPrefix) : pathname === href
          const showDot = (href === '/profile' && hasUnread) || (href === '/explore' && hasClubUnread)
          const color = active
            ? isDark ? 'text-white' : 'text-foreground'
            : isDark ? 'text-white/60' : 'text-muted-foreground'
          return (
            <li key={href}>
              <Link
                href={resolvedHref}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-12 items-center px-1.5 text-[clamp(0.8125rem,4.1vw,0.96875rem)] font-light transition-colors ${color}`}
              >
                {label}
                {showDot && <span className="absolute -right-0.5 top-3 size-1.5 rounded-full bg-destructive" />}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
