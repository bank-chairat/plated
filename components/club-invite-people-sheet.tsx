'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Search } from 'lucide-react'

import BottomSheet from '@/components/bottom-sheet'
import BobbingDots from '@/components/bobbing-dots'
import { createClient } from '@/lib/supabase/client'
import {
  searchProfiles,
  type SearchedProfile,
} from '@/lib/collab'
import { inviteClubMember } from '@/lib/club-collab'
import { useAppToast } from '@/components/app-toast'

type Props = {
  open: boolean
  clubId: string
  viewerId: string
  onClose: () => void
}

export default function ClubInvitePeopleSheet({
  open,
  clubId,
  viewerId,
  onClose,
}: Props) {
  const { showToast } = useAppToast()

  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchedProfile[]>([])
  const [excludedIds, setExcludedIds] = useState<string[]>([viewerId])

  const [loadingMembers, setLoadingMembers] = useState(false)
  const [searching, setSearching] = useState(false)
  const [invitingId, setInvitingId] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    let cancelled = false

    async function loadExistingMembers() {
      setLoadingMembers(true)

      const supabase = createClient()

      const { data, error } = await supabase
        .from('club_members')
        .select('user_id')
        .eq('club_id', clubId)

      if (cancelled) return

      if (error) {
        console.error(
          'Failed to load existing club members:',
          error,
        )
      }

      setExcludedIds([
        viewerId,
        ...(data ?? []).map((row) => row.user_id),
      ])

      setLoadingMembers(false)
    }

    loadExistingMembers()

    return () => {
      cancelled = true
    }
  }, [open, clubId, viewerId])

  useEffect(() => {
    if (!open) return

    const trimmed = query.trim()

    if (!trimmed) {
      setResults([])
      setSearching(false)
      return
    }

    setSearching(true)

    const timeout = setTimeout(async () => {
      const supabase = createClient()

      const found = await searchProfiles(
        supabase,
        trimmed,
        excludedIds,
      )

      setResults(found)
      setSearching(false)
    }, 300)

    return () => clearTimeout(timeout)
  }, [open, query, excludedIds])

  useEffect(() => {
    if (open) return

    const timeout = setTimeout(() => {
      setQuery('')
      setResults([])
      setInvitingId(null)
    }, 300)

    return () => clearTimeout(timeout)
  }, [open])

  async function handleInvite(profile: SearchedProfile) {
    if (invitingId) return

    setInvitingId(profile.id)

    const supabase = createClient()

    const { error } = await inviteClubMember(
      supabase,
      {
        clubId,
        actorId: viewerId,
        inviteeId: profile.id,
      },
    )

    setInvitingId(null)

    if (error) {
      showToast(error.message)
      return
    }

    setExcludedIds((current) => [
      ...current,
      profile.id,
    ])

    setResults((current) =>
      current.filter(
        (result) => result.id !== profile.id,
      ),
    )

    showToast(`Invited ${profile.name}`)
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Invite people"
      fullHeight
    >
      <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2.5">
        <Search
          size={17}
          className="shrink-0 text-muted-foreground"
        />

        <input
          autoFocus
          value={query}
          onChange={(event) =>
            setQuery(event.target.value)
          }
          placeholder="Search by name or handle"
          className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>

      <div className="mt-4">
        {loadingMembers || searching ? (
          <div className="flex justify-center py-10">
            <BobbingDots />
          </div>
        ) : results.length > 0 ? (
          <div className="flex flex-col">
            {results.map((profile) => {
              const inviting =
                invitingId === profile.id

              return (
                <button
                  key={profile.id}
                  type="button"
                  disabled={Boolean(invitingId)}
                  onClick={() =>
                    handleInvite(profile)
                  }
                  className="flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left disabled:opacity-50"
                >
                  <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-secondary">
                    {profile.image && (
                      <Image
                        src={profile.image}
                        alt={profile.name}
                        fill
                        className="object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-normal text-foreground">
                      {profile.name}
                    </p>

                    {profile.handle && (
                      <p className="truncate text-xs text-muted-foreground">
                        @{profile.handle}
                      </p>
                    )}
                  </div>

                  <span className="text-sm font-normal text-muted-foreground">
                    {inviting
                      ? 'Inviting…'
                      : 'Invite'}
                  </span>
                </button>
              )
            })}
          </div>
        ) : query.trim() ? (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No one found.
            </p>
          </div>
        ) : (
          <div className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              Search for someone to invite.
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  )
}
