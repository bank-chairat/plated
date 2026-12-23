'use client'

import { useEffect } from 'react'

// Shown instantly on navigation while club-page.tsx's data (club row,
// viewer membership, threads + author profiles) is still being fetched
// server-side — same reasoning as recipe/[recipeId]/loading.tsx: this
// is what closes the gap between tapping a club tile and seeing
// anything at all, since that page is a server component with several
// sequential/batched queries behind it.
//
// Needs 'use client' (unlike most loading.tsx files in this app) only
// because it also hides BottomNav — see the matching effect in
// club-view.tsx. Without this, the nav would flash visible for the
// instant this skeleton is showing and only hide once the real page
// mounts, instead of being gone for the whole navigation.
export default function ClubLoading() {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('nav-hidden', { detail: true }))
    return () => window.dispatchEvent(new CustomEvent('nav-hidden', { detail: false }))
  }, [])

  return (
    <div className="flex flex-col min-h-full animate-pulse pb-24">
      <div className="aspect-[3/2] bg-secondary shrink-0" />
      <div className="px-4 pt-4 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="h-6 w-2/3 rounded bg-secondary" />
          <div className="h-4 w-4/5 rounded bg-secondary" />
          <div className="flex items-center gap-3 mt-1">
            <div className="h-3 w-16 rounded bg-secondary" />
            <div className="h-7 w-16 rounded-full bg-secondary" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-secondary" />
          ))}
        </div>
      </div>
    </div>
  )
}
