'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { FACTS } from '@/components/recipe-parts'
import { Problem, SettingsPage } from '@/components/settings/settings-parts'
import { respondToClubInvite } from '@/lib/club-collab'
import { respondToCookInvite, respondToRecipeInvite } from '@/lib/collab'
import { SHOW_CLUBS } from '@/lib/features'
import { createClient } from '@/lib/supabase/client'

export type Notification = {
  id: string
  read: boolean
  created_at: string
  type: string
  cookId: string | null
  recipeId: string | null
  recipeTitle: string | null
  recipeImage: string | null
  recipePlate?: string | null
  clubId: string | null
  clubTitle: string | null
  clubImage: string | null
  clubSlug: string | null
  threadId: string | null
  threadTitle: string | null
  actorName: string
  actorImage: string | null
  rating: number | null
  comment: string | null
  /** Sourced from the relevant join table rather than `read`. */
  invitePending: boolean | null
}

const isInvite = (n: Notification) => n.type === 'cook_collab_invite' || n.type === 'recipe_collab_invite' || n.type === 'club_invite'

/** Tips and invites. Stars are gone, so a rating without words isn't news anymore. */
export function isShown(n: Notification) {
  if (n.type === 'club_invite' || n.type === 'thread_comment') return SHOW_CLUBS
  if (isInvite(n)) return Boolean(n.recipeId)
  return Boolean(n.comment && n.recipeId)
}

type Props = {
  notifications: Notification[]
  viewerId: string
  onBack: () => void
  onOpenRecipe: (recipeId: string) => void
  onInviteAnswered: () => void
}

export default function NotificationsPage({ notifications, viewerId, onBack, onOpenRecipe, onInviteAnswered }: Props) {
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [answers, setAnswers] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)

  async function answer(n: Notification, accept: boolean) {
    if (busyId) return
    setBusyId(n.id)
    setError(null)
    const supabase = createClient()
    const base = { inviteeId: viewerId, accept, notificationId: n.id }
    const result =
      n.type === 'club_invite' && n.clubId ? await respondToClubInvite(supabase, { ...base, clubId: n.clubId })
        : n.type === 'cook_collab_invite' && n.cookId ? await respondToCookInvite(supabase, { ...base, cookId: n.cookId })
          : n.type === 'recipe_collab_invite' && n.recipeId ? await respondToRecipeInvite(supabase, { ...base, recipeId: n.recipeId })
            : null
    setBusyId(null)
    if (!result || result.error) {
      if (result) console.error('Failed to answer invite:', result.error)
      setError('That didn’t go through. Please try again.')
      return
    }
    setAnswers((current) => ({ ...current, [n.id]: accept }))
    onInviteAnswered()
    router.refresh()
  }

  const shown = notifications.filter(isShown)

  return (
    <SettingsPage title={shown.length > 0 ? 'Notifications' : 'All quiet'} onBack={onBack}>
      {shown.length === 0 && <p className={`leading-relaxed text-pretty ${FACTS}`}>Tips on your recipes and invites to cook together show up here.</p>}

      <ul className="flex flex-col gap-9">
        {shown.map((n) => {
          const club = n.type === 'club_invite' || n.type === 'thread_comment'
          const picture = club ? n.clubImage : n.recipePlate ?? n.recipeImage
          const open = () => (club ? n.clubSlug && router.push(`/club/${n.clubSlug}`) : n.recipeId && onOpenRecipe(n.recipeId))
          const answered = n.id in answers ? (answers[n.id] ? 'You said yes' : 'You said no') : n.invitePending === false ? 'You answered this' : null
          return (
            <li key={n.id} className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <button type="button" onClick={open} className="block w-full text-left">
                  <span className={`flex items-center gap-2 ${FACTS}`}>
                    <Face name={n.actorName} image={n.actorImage} />
                    <span className="truncate"><span className="text-foreground">{n.actorName}</span> {ago(n.created_at)}</span>
                    {!n.read && !answered && <span aria-label="New" className="size-1.5 shrink-0 rounded-full bg-destructive" />}
                  </span>
                  <span className="mt-2.5 block font-serif text-[1.4rem] font-light leading-[1.2] tracking-tight text-foreground text-pretty">{headline(n)}</span>
                  {!isInvite(n) && <span className={`mt-1.5 block ${FACTS}`}>{club ? n.clubTitle : n.recipeTitle}</span>}
                </button>
                {isInvite(n) && (answered ? (
                  <p className={`mt-1.5 ${FACTS}`}>{answered}</p>
                ) : (
                  <div className="mt-1 flex gap-6 whitespace-nowrap">
                    <button type="button" disabled={busyId === n.id} onClick={() => answer(n, false)} className="h-11 text-[15px] font-light text-muted-foreground disabled:opacity-50">No thanks</button>
                    <button type="button" disabled={busyId === n.id} onClick={() => answer(n, true)} className="flex h-11 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-50">
                      {n.type === 'cook_collab_invite' ? 'Yes, we did' : 'Yes, join'}
                      <ArrowRight size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                ))}
              </div>
              {picture && (
                <button type="button" onClick={open} aria-label={`Open ${(club ? n.clubTitle : n.recipeTitle) ?? 'it'}`} className={`relative mt-1 size-[5.5rem] shrink-0 overflow-hidden bg-secondary ${n.recipePlate && !club ? 'rounded-full' : 'rounded-3xl'}`}>
                  <Image src={picture} alt="" fill className="object-cover" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <Problem>{error}</Problem>
    </SettingsPage>
  )
}

function headline(n: Notification) {
  if (n.type === 'cook_collab_invite') return `Did you cook ${n.recipeTitle ?? 'this'} together?`
  if (n.type === 'recipe_collab_invite') return `Share ${n.recipeTitle ?? 'this recipe'} as both your recipe?`
  if (n.type === 'club_invite') return `Join ${n.clubTitle ?? 'this club'}?`
  if (n.type === 'thread_comment') return `Wrote on ${n.threadTitle ?? 'a post'}`
  return `“${n.comment}”`
}

function Face({ name, image }: { name: string; image: string | null }) {
  return (
    <span className="relative flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-xs text-foreground">
      {image ? <Image src={image} alt="" fill className="object-cover" /> : name[0]?.toUpperCase()}
    </span>
  )
}

function ago(date: string) {
  const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000)
  const say = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} ago`
  if (minutes < 1) return 'just now'
  if (minutes < 60) return say(minutes, 'minute')
  if (minutes < 1440) return say(Math.floor(minutes / 60), 'hour')
  if (minutes < 10080) return say(Math.floor(minutes / 1440), 'day')
  if (minutes < 43200) return say(Math.floor(minutes / 10080), 'week')
  return new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}
