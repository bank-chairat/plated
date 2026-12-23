import type { SupabaseClient } from '@supabase/supabase-js'

export type SearchedProfile = {
  id: string
  name: string
  handle?: string | null
  image: string | null
}

export type CoOwnerRow = {
  id: string
  userId: string
  name: string
  image: string | null
  status: 'pending' | 'accepted'
  invitedBy: string
}

/** "Alex", "Alex and Sam", "Alex, Sam, and Jo" — standard list-joining
 * rules for however many names a display needs to credit (a cook or
 * recipe's accepted co-owners, from the viewer's perspective). */
export function joinNames(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}

/** A recipe or a cook log can have at most this many co-owners
 * (enforced again server-side by the recipe_co_owners_cap /
 * cook_co_owners_cap triggers — this constant just lets the UI show a
 * friendly message instead of a raw Postgres error). */
export const MAX_CO_OWNERS = 5

/** Simple name/handle search for the "cook this with someone" picker in
 * made-it-sheet.tsx and the recipe collaborator picker. Excludes the
 * searching user and anyone already invited/accepted — you can't invite
 * yourself, and re-searching for someone already in the list would just
 * offer a confusing duplicate-invite action. */
export async function searchProfiles(
  supabase: SupabaseClient,
  query: string,
  excludeUserIds: string[],
): Promise<SearchedProfile[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  let builder = supabase
    .from('profiles')
    .select('id, name, handle, image')
    .or(`name.ilike.%${trimmed}%,handle.ilike.%${trimmed}%`)
    .limit(8)

  if (excludeUserIds.length > 0) {
    builder = builder.not('id', 'in', `(${excludeUserIds.join(',')})`)
  }

  const { data, error } = await builder

  if (error) {
    console.error('Failed to search profiles:', error)
    return []
  }

  return data ?? []
}

function toCoOwnerRow(row: {
  user_id: string
  status: string
  invited_by: string
  // The disambiguated `profiles!*_fkey(...)` embed (needed because these
  // tables have two FKs to profiles) is typed by Supabase as an array
  // even though the FK is many-to-one, so accept either shape here.
  profiles: { name: string; image: string | null } | { name: string; image: string | null }[] | null
}): CoOwnerRow {
  const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
  return {
    id: row.user_id,
    userId: row.user_id,
    name: profile?.name ?? 'Someone',
    image: profile?.image ?? null,
    status: row.status as 'pending' | 'accepted',
    invitedBy: row.invited_by,
  }
}

/** All co-owner rows (pending + accepted) for a cook log, for the
 * "manage collaborators" UI on the owner's side. Sorted so accepted
 * co-owners lead and pending invites trail. */
export async function listCookCoOwners(
  supabase: SupabaseClient,
  cookId: string,
): Promise<CoOwnerRow[]> {
  const { data, error } = await supabase
    .from('cook_co_owners')
    // cook_co_owners has two FKs to profiles (user_id, invited_by), so
    // the embed needs the explicit constraint name below — otherwise
    // PostgREST can't disambiguate and the embed silently comes back
    // empty.
    .select('user_id, status, invited_by, profiles!cook_co_owners_user_id_fkey(name, image)')
    .eq('cook_id', cookId)

  if (error) {
    console.error('Failed to load cook co-owners:', error)
    return []
  }

  return (data ?? [])
    .map(toCoOwnerRow)
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'accepted' ? -1 : 1))
}

/** Invites someone as a co-owner of an existing cook log — adds a
 * 'pending' row and creates the notification that carries the
 * Accept/Decline actions. Nothing shows on the invitee's profile until
 * they accept (see lib/activity-feed.ts, which only ever includes
 * co-owner rows where status = 'accepted'). Each invitee gets their own
 * row, so several people can be invited to the same cook independently
 * — one person accepting or declining never affects another's invite. */
export async function inviteCookCoOwner(
  supabase: SupabaseClient,
  params: {
    cookId: string
    recipeId: string
    actorId: string
    inviteeId: string
  },
) {
  const { cookId, recipeId, actorId, inviteeId } = params

  const { count, error: countError } = await supabase
    .from('cook_co_owners')
    .select('*', { count: 'exact', head: true })
    .eq('cook_id', cookId)

  if (countError) return { error: countError }
  if ((count ?? 0) >= MAX_CO_OWNERS) {
    return { error: { message: `A cook can have at most ${MAX_CO_OWNERS} co-owners.` } }
  }

  // Guard against duplicate invites (e.g. a double-click, or re-inviting
  // someone who already has a pending/accepted row) — without this, two
  // rows and two notifications get created for the same person, and
  // later declining/removing one silently orphans the other's
  // notification with nothing left to accept.
  const { data: existing, error: existingError } = await supabase
    .from('cook_co_owners')
    .select('user_id')
    .eq('cook_id', cookId)
    .eq('user_id', inviteeId)
    .maybeSingle()

  if (existingError) return { error: existingError }
  if (existing) return { error: { message: 'This person is already invited or tagged on this cook.' } }

  const { error: insertError } = await supabase.from('cook_co_owners').insert({
    cook_id: cookId,
    user_id: inviteeId,
    invited_by: actorId,
    status: 'pending',
  })

  if (insertError) {
    // 23505 = unique_violation on (cook_id, user_id) — the maybeSingle
    // check above raced with a concurrent invite and lost; report the
    // same friendly message instead of a raw constraint error.
    if (insertError.code === '23505') {
      return { error: { message: 'This person is already invited or tagged on this cook.' } }
    }
    return { error: insertError }
  }

  const { error: notifError } = await supabase.from('notifications').insert({
    user_id: inviteeId,
    actor_id: actorId,
    recipe_id: recipeId,
    cook_id: cookId,
    type: 'cook_collab_invite',
  })

  return { error: notifError }
}

/** The invitee's response — accept makes the cook appear on their own
 * profile immediately (no refetch needed to reflect it elsewhere, since
 * each profile's own feed load will pick up the new status); decline
 * removes their row entirely, same end state as if they'd never been
 * invited. Other invitees on the same cook are untouched either way. */
export async function respondToCookInvite(
  supabase: SupabaseClient,
  params: {
    cookId: string
    inviteeId: string
    accept: boolean
    notificationId: string
  },
) {
  const { cookId, inviteeId, accept, notificationId } = params

  // .select() + checking the returned rows matters here — Supabase's
  // update()/delete() do NOT report an error when the WHERE clause
  // matches zero rows, they just resolve as if they succeeded with
  // nothing changed. Without this check, a stale/duplicate response
  // silently no-ops while the notification still gets marked read.
  const { data: updatedRows, error: respondError } = accept
    ? await supabase
      .from('cook_co_owners')
      .update({ status: 'accepted', responded_at: new Date().toISOString() })
      .eq('cook_id', cookId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')
      .select('user_id')
    : await supabase
      .from('cook_co_owners')
      .delete()
      .eq('cook_id', cookId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')
      .select('user_id')

  if (respondError) return { error: respondError }
  if (!updatedRows || updatedRows.length === 0) {
    return {
      error: {
        message: 'This invite no longer matches a pending collaboration — it may have already been responded to or removed.',
      },
    }
  }

  const { error: notifError } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId)

  return { error: notifError }
}

/** Removes a co-owner from a joint cook — used both by the owner
 * (removing a pending invite or an accepted co-owner) and by a
 * co-owner removing themselves. RLS enforces who's allowed to call
 * this for whom; never touches the original owner's row, per the
 * delete-semantics asymmetry: the original owner can fully delete the
 * post, a co-owner can only take their own name off it. */
export async function leaveCookCollaboration(
  supabase: SupabaseClient,
  params: { cookId: string; coOwnerId: string },
) {
  return supabase
    .from('cook_co_owners')
    .delete()
    .eq('cook_id', params.cookId)
    .eq('user_id', params.coOwnerId)
}

/** All co-owner rows (pending + accepted) for a recipe. */
export async function listRecipeCoOwners(
  supabase: SupabaseClient,
  recipeId: string,
): Promise<CoOwnerRow[]> {
  const { data, error } = await supabase
    .from('recipe_co_owners')
    // recipe_co_owners has two FKs to profiles (user_id, invited_by), so
    // the embed needs the explicit constraint name below — otherwise
    // PostgREST can't disambiguate and the embed silently comes back
    // empty.
    .select('user_id, status, invited_by, profiles!recipe_co_owners_user_id_fkey(name, image)')
    .eq('recipe_id', recipeId)

  if (error) {
    console.error('Failed to load recipe co-owners:', error)
    return []
  }

  return (data ?? [])
    .map(toCoOwnerRow)
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'accepted' ? -1 : 1))
}

/** Invites someone as a co-owner of a recipe — same shape as
 * inviteCookCoOwner, but the thing being shared is authorship of the
 * recipe itself (they can edit it once accepted — see the "accepted
 * recipe co-owners can edit the recipe" policy) rather than credit on a
 * single cook. Nothing shows on the invitee's Recipes tab until they
 * accept (see the recipes query in user-profile-sheet.tsx, which only
 * includes co-owner rows where status = 'accepted'). */
export async function inviteRecipeCoOwner(
  supabase: SupabaseClient,
  params: {
    recipeId: string
    actorId: string
    inviteeId: string
  },
) {
  const { recipeId, actorId, inviteeId } = params

  const { count, error: countError } = await supabase
    .from('recipe_co_owners')
    .select('*', { count: 'exact', head: true })
    .eq('recipe_id', recipeId)

  if (countError) return { error: countError }
  if ((count ?? 0) >= MAX_CO_OWNERS) {
    return { error: { message: `A recipe can have at most ${MAX_CO_OWNERS} co-owners.` } }
  }

  // Guard against duplicate invites (e.g. a double-click, or re-inviting
  // someone who already has a pending/accepted row) — without this, two
  // rows and two notifications get created for the same person, and
  // later declining/removing one silently orphans the other's
  // notification with nothing left to accept.
  const { data: existing, error: existingError } = await supabase
    .from('recipe_co_owners')
    .select('user_id')
    .eq('recipe_id', recipeId)
    .eq('user_id', inviteeId)
    .maybeSingle()

  if (existingError) return { error: existingError }
  if (existing) return { error: { message: 'This person is already invited or co-owns this recipe.' } }

  const { error: insertError } = await supabase.from('recipe_co_owners').insert({
    recipe_id: recipeId,
    user_id: inviteeId,
    invited_by: actorId,
    status: 'pending',
  })

  if (insertError) {
    // 23505 = unique_violation on (recipe_id, user_id) — the maybeSingle
    // check above raced with a concurrent invite and lost; report the
    // same friendly message instead of a raw constraint error.
    if (insertError.code === '23505') {
      return { error: { message: 'This person is already invited or co-owns this recipe.' } }
    }
    return { error: insertError }
  }

  const { error: notifError } = await supabase.from('notifications').insert({
    user_id: inviteeId,
    actor_id: actorId,
    recipe_id: recipeId,
    type: 'recipe_collab_invite',
  })

  return { error: notifError }
}

/** The invitee's response to a recipe co-ownership invite. */
export async function respondToRecipeInvite(
  supabase: SupabaseClient,
  params: {
    recipeId: string
    inviteeId: string
    accept: boolean
    notificationId: string
  },
) {
  const { recipeId, inviteeId, accept, notificationId } = params

  const { data: updatedRows, error: respondError } = accept
    ? await supabase
      .from('recipe_co_owners')
      .update({ status: 'accepted', responded_at: new Date().toISOString() })
      .eq('recipe_id', recipeId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')
      .select('user_id')
    : await supabase
      .from('recipe_co_owners')
      .delete()
      .eq('recipe_id', recipeId)
      .eq('user_id', inviteeId)
      .eq('status', 'pending')
      .select('user_id')

  if (respondError) return { error: respondError }
  if (!updatedRows || updatedRows.length === 0) {
    return {
      error: {
        message: 'This invite no longer matches a pending collaboration — it may have already been responded to or removed.',
      },
    }
  }

  const { error: notifError } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId)

  return { error: notifError }
}

/** Removes a co-owner from a recipe — the recipe stays with the
 * original owner exactly as it was, just without that collaborator's
 * name on it (and it drops off the co-owner's own Recipes tab, since
 * they're no longer credited). Never deletes the recipe itself — that's
 * the original owner's call alone. Used both for owner-initiated
 * removal and a co-owner leaving on their own. */
export async function leaveRecipeCollaboration(
  supabase: SupabaseClient,
  params: { recipeId: string; coOwnerId: string },
) {
  return supabase
    .from('recipe_co_owners')
    .delete()
    .eq('recipe_id', params.recipeId)
    .eq('user_id', params.coOwnerId)
}
