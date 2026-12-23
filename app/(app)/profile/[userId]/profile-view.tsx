'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import {
  useRouter,
  useSearchParams,
} from 'next/navigation'
import {
  ArrowRight,
  MoreHorizontal,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'

import { createClient } from '@/lib/supabase/client'

import NotificationsPage, { isShown, type Notification } from '@/components/notifications-page'
import { SettingsPage } from '@/components/settings/settings-parts'
import MarkNotificationsRead from '@/components/mark-notifications-read'
import BottomSheet from '@/components/bottom-sheet'
import CreateRecipeForm from '@/components/create-recipe-form'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import ProfileEditForm from '@/components/profile-edit-form'

import Settings, { type SettingsScreen } from '@/components/settings/settings'
import ProfileActivityFeed from '@/components/profile-activity-feed'
import ProfileRecipeList from '@/components/profile-recipe-list'
import CookingCalendar from '@/components/cooking-calendar'
import { BackButton, FACTS, useTitleBar } from '@/components/recipe-parts'

type SupabaseProfile = {
  id: string
  name: string | null
  handle: string | null
  bio: string | null
  image: string | null
  level: string
  tokens: number
  is_premium?: boolean
  cancel_at?: string | null
  created_at: string
}

type Badge = {
  id: string
  label: string
}

type ProfileRecipe = {
  id: string
  title: string
  image: string
  plate_image?: string | null
  time_minutes: number
  difficulty: string
  match_percent: number
}

type Props = {
  profile:
  | SupabaseProfile
  | null
  | undefined

  badges: Badge[]
  recipes: ProfileRecipe[]
  totalSaves: number
  isOwn: boolean
  authUser: User
  notifications: Notification[]
}

export default function ProfileView({
  profile,
  badges,
  recipes,
  totalSaves,
  isOwn,
  authUser,
  notifications,
}: Props) {
  const router = useRouter()
  const searchParams =
    useSearchParams()

  const [
    createOpen,
    setCreateOpen,
  ] = useState(false)

  const [
    viewerRecipeId,
    setViewerRecipeId,
  ] = useState<
    string | null
  >(null)

  const [
    notificationsOpen,
    setNotificationsOpen,
  ] = useState(false)

  const [
    editOpen,
    setEditOpen,
  ] = useState(false)

  const [
    settingsScreen,
    setSettingsScreen,
  ] =
    useState<SettingsScreen | null>(
      null,
    )

  const [
    profileTab,
    setProfileTab,
  ] = useState<'cooked' | 'recipes' | 'activity'>(isOwn ? 'cooked' : 'recipes')

  const [optionsOpen, setOptionsOpen] = useState(false)
  const [hiddenOpen, setHiddenOpen] = useState(false)
  const [newsRecipeId, setNewsRecipeId] = useState<string | null>(null)

  const nameRef = useRef<HTMLHeadingElement>(null)
  const bar = useTitleBar(nameRef, Boolean(profile))

  const [
    activityRefreshKey,
    setActivityRefreshKey,
  ] = useState(0)

  useEffect(() => {
    if (
      searchParams.get(
        'openSubscription',
      ) === '1'
    ) {
      setSettingsScreen(
        'plan',
      )

      router.replace(
        `/profile/${profile?.id ??
        authUser.id
        }`,
      )
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  async function handleSignOut() {
    const supabase =
      createClient()

    await supabase.auth.signOut()

    router.push('/auth/login')
    router.refresh()
  }

  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 py-16 text-center">
        <div>
          <p className="font-light text-foreground">
            Profile unavailable
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            We couldn&apos;t
            load this profile.
            Please try again.
          </p>
        </div>
      </div>
    )
  }

  const displayName =
    profile.name ??
    authUser.email ??
    'Unnamed cook'

  const handle =
    profile.handle ??
    `@${displayName
      .toLowerCase()
      .replace(/\s+/g, '')}`

  const hasUnreadNotifications =
    notifications.some((notification) => isShown(notification) && !notification.read)

  const tabs = isOwn ? (['cooked', 'recipes', 'activity'] as const) : (['recipes', 'activity'] as const)
  const optionWord = 'flex h-14 w-full items-center justify-center font-serif text-2xl font-light text-foreground'

  function goBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back()
    else router.push('/discover')
  }

  // One panel closes before the next one opens.
  function pick(open: () => void) {
    setOptionsOpen(false)
    window.setTimeout(open, 150)
  }

  return (
    <div className="relative -mt-[env(safe-area-inset-top)] min-h-full overflow-x-clip px-6 pb-24 [container-type:inline-size]">
      <div className="pointer-events-none sticky top-[calc(env(safe-area-inset-top)*-1)] z-30 h-0">
        <div
          ref={bar.barRef}
          aria-hidden
          style={{ opacity: bar.solid }}
          className="absolute -inset-x-6 top-0 bg-background pb-2 pl-[4.25rem] pr-6 pt-[max(0.75rem,env(safe-area-inset-top))]"
        >
          <span className={`block truncate font-serif text-xl font-light leading-[2.75rem] text-foreground transition-opacity duration-200 ${bar.past ? 'opacity-100' : 'opacity-0'}`}>{displayName}</span>
        </div>
        <div className="pointer-events-auto absolute -left-3 top-[max(0.75rem,env(safe-area-inset-top))]">
          {isOwn ? (
            <button type="button" onClick={() => setOptionsOpen(true)} aria-label="Options" className="relative flex size-11 items-center justify-center text-foreground">
              <MoreHorizontal size={22} strokeWidth={1.5} />
              {hasUnreadNotifications && <span className="absolute right-1.5 top-2.5 size-1.5 rounded-full bg-destructive" />}
            </button>
          ) : (
            <BackButton onClick={goBack} />
          )}
        </div>
      </div>

      {/* The cook, half off the corner like a plate. Tap your own to change it. */}
      <button
        type="button"
        disabled={!isOwn}
        onClick={() => setEditOpen(true)}
        aria-label={isOwn ? 'Change your photo' : displayName}
        className="absolute right-[-11.7cqw] top-[calc(env(safe-area-inset-top)*0.35-11.7cqw)] flex size-[56.5cqw] max-h-80 max-w-80 items-center justify-center overflow-hidden rounded-full bg-secondary"
      >
        {profile.image ? (
          <Image src={profile.image} alt="" fill className="object-cover" />
        ) : (
          <span className="select-none pr-[4cqw] pt-[8cqw] font-serif text-[22cqw] font-light leading-none text-foreground">{displayName[0].toUpperCase()}</span>
        )}
      </button>

      <div className="relative pt-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)]">
        <h1 ref={nameRef} className="max-w-[calc(100%-38cqw)] font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-foreground [overflow-wrap:anywhere]">{displayName}</h1>
        <p className={`mt-2 ${FACTS}`}>{profile.level}, {handle.startsWith('@') ? handle : `@${handle}`}</p>
        {profile.bio && <p className="mt-6 text-[15px] leading-relaxed text-foreground">{profile.bio}</p>}
        <p className={`mt-0.5 ${FACTS}`}>
          {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}
          {totalSaves > 0 && `, saved ${totalSaves} ${totalSaves === 1 ? 'time' : 'times'}`}
        </p>
      </div>

      {isOwn && notifications.length > 0 && <MarkNotificationsRead userId={profile.id} hasUnread={hasUnreadNotifications} />}

      <div className="mb-5 mt-6 flex gap-6" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={profileTab === tab}
            onClick={() => setProfileTab(tab)}
            className={`h-11 border-b font-serif text-xl font-light capitalize outline-none transition-colors ${profileTab === tab ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {profileTab === 'cooked' ? (
        <CookingCalendar refreshKey={`${activityRefreshKey} ${viewerRecipeId ?? ''}`} userId={profile.id} onOpenRecipe={setViewerRecipeId} />
      ) : profileTab === 'activity' ? (
        <div className="-mx-6">
          <ProfileActivityFeed key={`activity-${activityRefreshKey}`} profileUserId={profile.id} isOwn={isOwn} onOpenRecipe={setViewerRecipeId} />
        </div>
      ) : (
        <>
          <ProfileRecipeList recipes={recipes} facts={(recipe) => `${recipe.time_minutes} min, ${recipe.difficulty.toLowerCase()}`} onOpen={setViewerRecipeId} />
          {recipes.length === 0 && <p className={FACTS}>{isOwn ? 'Nothing here yet. Share something you cook a lot.' : 'Nothing here yet.'}</p>}
          {isOwn && (
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setCreateOpen(true)} className="flex h-11 items-center gap-1.5 text-[15px] text-foreground">
                Add a recipe
                <ArrowRight size={16} strokeWidth={1.5} />
              </button>
            </div>
          )}
        </>
      )}

      {isOwn && (
        <BottomSheet open={optionsOpen} onClose={() => setOptionsOpen(false)} minHeightVh={0}>
          <div className="pb-3 text-center">
            <button type="button" onClick={() => pick(() => setNotificationsOpen(true))} className={optionWord}>Notifications</button>
            <button type="button" onClick={() => pick(() => setEditOpen(true))} className={optionWord}>Edit profile</button>
            <button type="button" onClick={() => pick(() => setHiddenOpen(true))} className={optionWord}>Hidden</button>
            <button type="button" onClick={() => pick(() => setSettingsScreen('menu'))} className={optionWord}>Settings</button>
          </div>
        </BottomSheet>
      )}

      {isOwn && (
        <BottomSheet open={hiddenOpen} onClose={() => setHiddenOpen(false)} page contentClassName="px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <SettingsPage title="Hidden" onBack={() => setHiddenOpen(false)}>
            <div className="-mx-6">
              <ProfileActivityFeed key={`private-${activityRefreshKey}`} profileUserId={profile.id} isOwn onOpenRecipe={setViewerRecipeId} mode="private" />
            </div>
          </SettingsPage>
        </BottomSheet>
      )}

      {isOwn && (
        <Settings
          screen={settingsScreen}
          onScreen={setSettingsScreen}
          isPremium={Boolean(profile.is_premium)}
          cancelAt={profile.cancel_at}
          email={authUser.email}
          onEditProfile={() => {
            setSettingsScreen(null)
            setEditOpen(true)
          }}
          onSignOut={handleSignOut}
        />
      )}

      {isOwn && (
        <BottomSheet open={editOpen} onClose={() => setEditOpen(false)} page contentClassName="px-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {editOpen && (
            <ProfileEditForm
              userId={profile.id}
              initialName={profile.name ?? ''}
              initialHandle={profile.handle ?? ''}
              initialBio={profile.bio ?? ''}
              initialImage={profile.image}
              onClose={() => setEditOpen(false)}
            />
          )}
        </BottomSheet>
      )}

      {isOwn && (
        <BottomSheet
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          page
        >
          {createOpen && (
            <CreateRecipeForm
              userId={
                authUser.id
              }
              authorName={
                displayName
              }
              authorImage={
                profile.image
              }
              authorLevel={
                profile.level
              }
              onClose={() =>
                setCreateOpen(
                  false,
                )
              }
              onSaved={(
                newRecipeId,
              ) => {
                setCreateOpen(
                  false,
                )
  
                router.refresh()
  
                if (
                  newRecipeId
                ) {
                  window.setTimeout(
                    () => {
                      setViewerRecipeId(
                        newRecipeId,
                      )
                    },
                    150,
                  )
                }
              }}
            />
          )}
        </BottomSheet>
      )}

      <BottomSheet
        open={Boolean(
          viewerRecipeId,
        )}
        onClose={() =>
          setViewerRecipeId(
            null,
          )
        }
        page
      >
        {viewerRecipeId && (
          <RecipeSheetContent
            recipeId={
              viewerRecipeId
            }
            viewerId={
              authUser.id
            }
            onBack={() =>
              setViewerRecipeId(
                null,
              )
            }
            onChanged={() =>
              router.refresh()
            }
          />
        )}
      </BottomSheet>

      {isOwn && (
        <BottomSheet open={notificationsOpen} onClose={() => setNotificationsOpen(false)} page contentClassName="px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <NotificationsPage
            notifications={notifications}
            viewerId={authUser.id}
            onBack={() => setNotificationsOpen(false)}
            onOpenRecipe={setNewsRecipeId}
            onInviteAnswered={() => setActivityRefreshKey((key) => key + 1)}
          />
          {/* On top of the list, so going back finds it where you left it. */}
          <BottomSheet open={Boolean(newsRecipeId)} onClose={() => setNewsRecipeId(null)} page>
            {newsRecipeId && <RecipeSheetContent recipeId={newsRecipeId} viewerId={authUser.id} onBack={() => setNewsRecipeId(null)} />}
          </BottomSheet>
        </BottomSheet>
      )}
    </div>
  )
}
