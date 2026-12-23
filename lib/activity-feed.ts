import type { SupabaseClient } from '@supabase/supabase-js'

export type ActivityEvent =
  | {
    type: 'cooked'
    id: string
    recipeId: string
    recipeTitle: string
    recipeImage: string
    /** Square crop of the dish, shown round. */
    recipePlate: string | null
    authorName: string
    authorImage: string | null
    timesCooked: number
    /** The photos the person attached to their most recent cook of this
     * recipe (via made-it-sheet.tsx), if any — distinct from
     * recipeImage, which is always the recipe's own stock photo. Empty
     * when they logged the cook without a photo. */
    cookPhotos: string[]
    /** Their note from that same most-recent cook, if any. */
    cookNote: string | null
    /** The specific recipe_cooks row id behind the photos/note above —
     * needed to edit them in place, since a "cooked" entry can
     * represent several collapsed cook-log rows (see the collapsing
     * logic below) and editing only ever touches the most recent one,
     * not the whole history. */
    cookRowId: string
    /** The other people on a joint cook, once accepted — empty for a
     * solo cook. See supabase/migrations/add_multi_co_owners.sql: a
     * cook can have up to MAX_CO_OWNERS co-owners, and each only shows
     * up here once they've individually accepted their invite (pending
     * co-owners never show up here at all, on any profile, including
     * their own). Built up incrementally as people accept — an
     * invitee's name lands in this list the moment they accept, not
     * before, and independently of whether any other invitee has. */
    coOwners: { id: string; name: string; image: string | null }[]
    /** Whether the *profile this feed belongs to* is the co-owner side
     * of a joint cook, rather than the original owner — determines
     * delete semantics in profile-activity-feed.tsx (the original
     * owner can delete the whole post; a co-owner can only remove
     * themselves from it). Always false for a solo cook. */
    viewerIsCoOwner: boolean
    createdAt: string
  }
  | {
    type: 'reviewed'
    id: string
    recipeId: string
    recipeTitle: string
    recipeImage: string
    /** Square crop of the dish, shown round. */
    recipePlate: string | null
    authorName: string
    authorImage: string | null
    rating: number | null
    comment: string | null
    createdAt: string
  }
  | {
    type: 'badge'
    id: string
    label: string
    createdAt: string
  }

const PAGE_SIZE = 20

/** Assembles one page of a profile's activity feed by merging four
 * independent tables and sorting by time — see the comment atop
 * supabase/migrations/add_activity_feed.sql for why this is computed at
 * read time instead of written to a dedicated events table. Fine for a
 * single profile's feed; would need rethinking (e.g. a real event log)
 * if this ever powers a cross-user "following" feed instead.
 *
 * `before` is a cursor — pass the `createdAt` of the last event from
 * the previous page to get the next one.
 *
 * `onlyHidden` flips the filter instead of adding a separate code path
 * — the Private tab (profile-view.tsx) is meant to look and behave
 * exactly like the Activity tab, just showing the inverse set of
 * events, so it reuses this same assembly logic and the same
 * ProfileActivityFeed component rather than a parallel "manage hidden
 * items" UI. When true, each returned event also carries the
 * underlying hidden_activity row's own id (as hiddenRowId) — needed to
 * actually call unhideActivityEvent, since that deletes by the hide
 * row's id, not the event's own id. */
export async function loadProfileActivity(
  supabase: SupabaseClient,
  profileUserId: string,
  before?: string,
  onlyHidden = false,
): Promise<{
  events: ActivityEvent[]
  hasMore: boolean
  hiddenRowIdByEventId: Record<string, string>
}> {
  // Overfetch a little more than one page from each source, since after
  // merging four sources and filtering hidden ones we don't know ahead
  // of time which will actually land in the final top PAGE_SIZE.
  const fetchLimit = PAGE_SIZE * 2

  function applyCursor<T>(query: T): T {
    if (!before) return query
    // @ts-expect-error — lt() exists on every query builder we call
    // this with; the generic here is just to keep call sites terse.
    return query.lt('created_at', before)
  }

  // A profile's cook feed needs rows it owns outright, plus rows it was
  // invited into and has *accepted* — a pending invite never shows
  // here, on either side, until it's accepted. Since co-ownership now
  // lives in a separate join table (a cook can have several co-owners),
  // that second set is resolved as its own query first.
  const { data: acceptedCoOwnedCookIds, error: acceptedCookIdsError } = await supabase
    .from('cook_co_owners')
    .select('cook_id')
    .eq('user_id', profileUserId)
    .eq('status', 'accepted')

  if (acceptedCookIdsError) console.error('Failed to load cook_co_owners:', acceptedCookIdsError)

  const coOwnedCookIds = (acceptedCoOwnedCookIds ?? []).map((r) => r.cook_id)

  const [
    { data: hiddenRows, error: hiddenError },
    { data: cookRows, error: cookError },
    { data: reviewRows, error: reviewError },
    { data: badgeRows, error: badgeError },
  ] = await Promise.all([
    supabase
      .from('hidden_activity')
      .select('id, event_type, event_id')
      .eq('user_id', profileUserId),
    applyCursor(
      supabase
        .from('recipe_cooks')
        .select('id, user_id, recipe_id, photo_urls, note, created_at')
        .or(
          coOwnedCookIds.length > 0
            ? `user_id.eq.${profileUserId},id.in.(${coOwnedCookIds.join(',')})`
            : `user_id.eq.${profileUserId}`,
        )
        .order('created_at', { ascending: false })
        .limit(fetchLimit),
    ),
    applyCursor(
      supabase
        .from('reviews')
        .select('id, recipe_id, rating, comment, created_at')
        .eq('user_id', profileUserId)
        .eq('is_author_note', false)
        // Comments live on the recipe itself only, not the profile
        // feed — a comment-only row (rating: null) would otherwise
        // show up here mislabeled as "Rated" with no stars to back it
        // up, since CommentForm always posts a fresh row per comment
        // rather than updating one in place the way ratings do.
        .not('rating', 'is', null)
        .order('created_at', { ascending: false })
        .limit(fetchLimit),
    ),
    applyCursor(
      supabase
        .from('user_badges')
        .select('id, label, created_at')
        .eq('user_id', profileUserId)
        .order('created_at', { ascending: false })
        .limit(fetchLimit),
    ),
  ])

  // These previously failed silently — a missing column (e.g. the
  // add_joint_cooked_posts.sql migration not having run yet) would
  // error out the whole recipe_cooks query, and `cookRows ?? []`
  // downstream would just quietly produce zero cook events instead of
  // surfacing why. Logging here at least makes that visible in the
  // console instead of looking like "nothing happened."
  if (hiddenError) console.error('Failed to load hidden_activity:', hiddenError)
  if (cookError) console.error('Failed to load recipe_cooks:', cookError)
  if (reviewError) console.error('Failed to load reviews:', reviewError)
  if (badgeError) console.error('Failed to load user_badges:', badgeError)

  const hiddenRowIdByKey = new Map(
    (hiddenRows ?? []).map(
      (row) => [`${row.event_type}:${row.event_id}`, row.id],
    ),
  )

  // The single line that actually implements onlyHidden: same key
  // lookup either way, just inverted. Everything else below is
  // identical to the public-feed assembly.
  function isIncluded(key: string) {
    return onlyHidden ? hiddenRowIdByKey.has(key) : !hiddenRowIdByKey.has(key)
  }

  // Collapse repeat cooks of the same recipe into one entry, keeping
  // the most recent cook's timestamp, photo, and note, plus a running
  // count — see the migration comment for why the hide key is the
  // recipe id, not any one cook's row id. Rows arrive newest-first (the
  // query above orders by created_at desc), so the first row seen for
  // a recipe is always its latest cook — no need to compare timestamps
  // to decide whether to overwrite photo/note.
  const cooksByRecipe = new Map<
    string,
    {
      count: number
      latestCreatedAt: string
      latestPhotoUrls: string[]
      latestNote: string | null
      latestRowId: string
      /** The row's own owner (recipe_cooks.user_id) — used below to
       * tell whether the profile this feed belongs to is that owner
       * or one of its (accepted) co-owners. */
      latestRowOwnerId: string
    }
  >()
  for (const row of cookRows ?? []) {
    const existing = cooksByRecipe.get(row.recipe_id)
    if (!existing) {
      cooksByRecipe.set(row.recipe_id, {
        count: 1,
        latestCreatedAt: row.created_at,
        latestPhotoUrls: row.photo_urls ?? [],
        latestNote: row.note,
        latestRowId: row.id,
        latestRowOwnerId: row.user_id,
      })
    } else {
      existing.count += 1
    }
  }

  // Resolve accepted co-owners for just the latest cook row of each
  // collapsed recipe entry — a cook can now have several, so this is a
  // one-to-many lookup rather than the single co_owner_id column it
  // used to be.
  const latestRowIds = [...cooksByRecipe.values()].map((c) => c.latestRowId)
  const { data: coOwnerRows, error: coOwnerRowsError } =
    latestRowIds.length > 0
      ? await supabase
        .from('cook_co_owners')
        .select('cook_id, user_id')
        .in('cook_id', latestRowIds)
        .eq('status', 'accepted')
      : { data: [] as { cook_id: string; user_id: string }[], error: null }

  if (coOwnerRowsError) console.error('Failed to load cook_co_owners:', coOwnerRowsError)

  const coOwnerIdsByCookRowId = new Map<string, string[]>()
  for (const row of coOwnerRows ?? []) {
    const list = coOwnerIdsByCookRowId.get(row.cook_id) ?? []
    list.push(row.user_id)
    coOwnerIdsByCookRowId.set(row.cook_id, list)
  }

  const recipeIds = [
    ...new Set([
      ...cooksByRecipe.keys(),
      ...(reviewRows ?? []).map((r) => r.recipe_id),
    ]),
  ]

  const { data: recipeLookupRows } =
    recipeIds.length > 0
      ? await supabase
        .from('recipes')
        .select('*')
        .in('id', recipeIds)
      : {
        data: [] as {
          id: string
          title: string
          image: string
          plate_image?: string | null
          user_id: string
        }[],
      }

  const recipeLookup = new Map(
    (recipeLookupRows ?? []).map((r) => [r.id, r]),
  )

  const authorIds = [
    ...new Set([
      ...(recipeLookupRows ?? []).map((r) => r.user_id),
      ...[...cooksByRecipe.values()].map((c) => c.latestRowOwnerId),
      ...[...coOwnerIdsByCookRowId.values()].flat(),
    ]),
  ]

  const { data: authorRows } =
    authorIds.length > 0
      ? await supabase
        .from('profiles')
        .select('id, name, image')
        .in('id', authorIds)
      : { data: [] as { id: string; name: string; image: string | null }[] }

  const authorLookup = new Map(
    (authorRows ?? []).map((a) => [a.id, a]),
  )

  const events: ActivityEvent[] = []

  for (const [recipeId, cook] of cooksByRecipe) {
    if (!isIncluded(`cooked:${recipeId}`)) continue
    const recipe = recipeLookup.get(recipeId)
    if (!recipe) continue
    const author = authorLookup.get(recipe.user_id)
    // Everyone credited on this cook besides the profile viewing it —
    // if the viewer IS the row owner, that's every accepted co-owner;
    // if the viewer is one of the co-owners, that's the owner plus any
    // other accepted co-owners.
    const acceptedCoOwnerIds = coOwnerIdsByCookRowId.get(cook.latestRowId) ?? []
    const viewerIsCoOwner = cook.latestRowOwnerId !== profileUserId
    const creditedIds = viewerIsCoOwner
      ? [cook.latestRowOwnerId, ...acceptedCoOwnerIds.filter((id) => id !== profileUserId)]
      : acceptedCoOwnerIds
    const coOwners = creditedIds
      .map((id) => authorLookup.get(id))
      .filter((p): p is { id: string; name: string; image: string | null } => p != null)
    events.push({
      type: 'cooked',
      id: `cooked:${recipeId}`,
      recipeId,
      recipeTitle: recipe.title,
      recipeImage: recipe.image,
      recipePlate: recipe.plate_image ?? null,
      authorName: author?.name ?? 'Someone',
      authorImage: author?.image ?? null,
      timesCooked: cook.count,
      cookPhotos: cook.latestPhotoUrls,
      cookNote: cook.latestNote,
      cookRowId: cook.latestRowId,
      coOwners,
      viewerIsCoOwner,
      createdAt: cook.latestCreatedAt,
    })
  }

  for (const row of reviewRows ?? []) {
    if (!isIncluded(`reviewed:${row.id}`)) continue
    const recipe = recipeLookup.get(row.recipe_id)
    if (!recipe) continue
    const author = authorLookup.get(recipe.user_id)
    events.push({
      type: 'reviewed',
      id: `reviewed:${row.id}`,
      recipeId: row.recipe_id,
      recipeTitle: recipe.title,
      recipeImage: recipe.image,
      recipePlate: recipe.plate_image ?? null,
      authorName: author?.name ?? 'Someone',
      authorImage: author?.image ?? null,
      rating: row.rating,
      comment: row.comment,
      createdAt: row.created_at,
    })
  }

  for (const row of badgeRows ?? []) {
    if (!isIncluded(`badge:${row.id}`)) continue
    events.push({
      type: 'badge',
      id: `badge:${row.id}`,
      label: row.label,
      createdAt: row.created_at,
    })
  }

  events.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

  const pageEvents = events.slice(0, PAGE_SIZE)
  const hasMore = events.length > PAGE_SIZE

  // Only needed (and only populated) in onlyHidden mode — the public
  // feed never needs to unhide anything, so there's nothing to look up.
  const hiddenRowIdByEventId: Record<string, string> = {}
  if (onlyHidden) {
    for (const event of pageEvents) {
      const key =
        event.type === 'cooked'
          ? `cooked:${event.recipeId}`
          : event.type === 'reviewed'
            ? `reviewed:${event.id.replace('reviewed:', '')}`
            : `badge:${event.id.replace('badge:', '')}`
      const hiddenRowId = hiddenRowIdByKey.get(key)
      if (hiddenRowId) hiddenRowIdByEventId[event.id] = hiddenRowId
    }
  }

  return { events: pageEvents, hasMore, hiddenRowIdByEventId }
}

export async function hideActivityEvent(
  supabase: SupabaseClient,
  userId: string,
  eventType: 'cooked' | 'reviewed' | 'badge',
  eventId: string,
) {
  return supabase.from('hidden_activity').insert({
    user_id: userId,
    event_type: eventType,
    event_id: eventId,
  })
}

export async function unhideActivityEvent(
  supabase: SupabaseClient,
  hiddenRowId: string,
) {
  return supabase.from('hidden_activity').delete().eq('id', hiddenRowId)
}
