import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ClubView from './club-view'

type Props = {
  params: Promise<{ slug: string }>
}

export default async function ClubPage({
  params,
}: Props) {
  const { slug } = await params

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: club } = await supabase
    .from('clubs')
    .select(`
      id,
      slug,
      title,
      description,
      image,
      member_count,
      created_by,
      created_at
    `)
    .eq('slug', slug)
    .maybeSingle()

  if (!club) {
    notFound()
  }

  const [
    { data: membershipRow },
    { data: threadRows },
    { data: creator },
    { data: viewerProfile },
  ] = await Promise.all([
    // last_seen_at captured here is your *previous* visit, before this
    // page load updates it — the new-comment-count computation below
    // needs that old value; the update to "now" happens further down,
    // after it's already been read into this JS variable.
    supabase
      .from('club_members')
      .select('status, last_seen_at')
      .eq('club_id', club.id)
      .eq('user_id', user.id)
      .maybeSingle(),

    // Default order is hot score (likes decayed against age), not
    // pure recency — queries the club_threads_ranked view rather than
    // the base table, since hot_score is computed at read time (it's
    // inherently time-dependent, can't be a stored column that stays
    // accurate on its own). Inserts/updates still target the base
    // club_threads table directly (see club-view.tsx) — this is only
    // for reading the list back in order.
    supabase
      .from('club_threads_ranked')
      .select(
        'id, title, body, image, images, pinned, reply_count, like_count, created_at, author_id, recipe_id',
      )
      .eq('club_id', club.id)
      .order('pinned', {
        ascending: false,
      })
      .order('hot_score', {
        ascending: false,
      }),

    supabase
      .from('profiles')
      .select('id, name, image')
      .eq('id', club.created_by)
      .maybeSingle(),

    // Viewer's own name/image — needed so a freshly created post can
    // render its author immediately in the optimistic top-of-list
    // insert (see club-view.tsx's handleCreateThread) without waiting
    // on a full refetch just to know your own display name.
    supabase
      .from('profiles')
      .select('id, name, image')
      .eq('id', user.id)
      .single(),
  ])

  // Opening the club counts as "you've seen its current activity" —
  // fire-and-forget (not awaited-for-correctness) since a failed
  // update here just means the "new post" badges might linger a
  // little longer, not something worth blocking the page render over.
  // Fired after membershipRow was already captured above, so
  // isNewPost below still compares against the pre-update timestamp,
  // not this one.
  supabase
    .from('club_members')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('club_id', club.id)
    .eq('user_id', user.id)
    .then(({ error }) => {
      if (error) console.error('Failed to mark club as seen:', error)
    })

  const threads = threadRows ?? []

  const threadIds = threads.map(
    (thread) => thread.id,
  )

  // No baseline at all (never visited before — no club_members row, or
  // browsing without having joined) means there's nothing meaningful
  // to compare against, so every post's isNewPost comes back false
  // rather than treating the entire history as new.
  const lastVisitedAt = membershipRow?.last_seen_at ?? null

  const { data: likedRows } = threadIds.length
    ? await supabase
      .from('thread_likes')
      .select('thread_id')
      .eq('user_id', user.id)
      .in('thread_id', threadIds)
    : { data: [] }

  const likedThreadIds = new Set(
    (likedRows ?? []).map(
      (row) => row.thread_id,
    ),
  )

  const authorIds = [
    ...new Set(
      threads.map(
        (thread) =>
          thread.author_id,
      ),
    ),
  ]

  const { data: authors } =
    authorIds.length
      ? await supabase
        .from('profiles')
        .select(
          'id, name, image',
        )
        .in('id', authorIds)
      : { data: [] }

  const authorMap =
    Object.fromEntries(
      (authors ?? []).map(
        (author) => [
          author.id,
          author,
        ],
      ),
    )

  // Attached recipe (optional, "check out this thing I made" — or
  // something you saved from someone else) — a second batch fetch same
  // shape as the author one above, just against recipes instead of
  // profiles. user_id is pulled along so the recipe's own author (not
  // necessarily the poster) can be resolved below, matching how
  // profile-activity-feed.tsx credits a referenced recipe's real author.
  const recipeIds = [
    ...new Set(
      threads
        .map((thread) => thread.recipe_id)
        .filter((id): id is string => id !== null),
    ),
  ]

  const { data: attachedRecipes } =
    recipeIds.length
      ? await supabase.from('recipes').select('id, title, image, user_id').in('id', recipeIds)
      : { data: [] }

  const recipeAuthorIds = [...new Set((attachedRecipes ?? []).map((r) => r.user_id))]
  const { data: recipeAuthors } =
    recipeAuthorIds.length
      ? await supabase.from('profiles').select('id, name, image').in('id', recipeAuthorIds)
      : { data: [] }
  const recipeAuthorMap = Object.fromEntries((recipeAuthors ?? []).map((a) => [a.id, a]))

  const recipeMap = Object.fromEntries(
    (attachedRecipes ?? []).map((r) => [
      r.id,
      {
        id: r.id,
        title: r.title,
        image: r.image,
        author: recipeAuthorMap[r.user_id] ?? { id: r.user_id, name: 'Unknown', image: null },
      },
    ]),
  )

  const enrichedThreads =
    threads.map((thread) => ({
      ...thread,
      // Backward-compat merge: posts created before the images-array
      // column existed still have their photo in the old singular
      // `image` field. New posts write to `images` and leave `image`
      // null, so this only ever fires for pre-migration rows.
      images:
        thread.images && thread.images.length > 0
          ? thread.images
          : thread.image
            ? [thread.image]
            : [],
      recipe: thread.recipe_id ? (recipeMap[thread.recipe_id] ?? null) : null,
      liked:
        likedThreadIds.has(
          thread.id,
        ),
      isNewPost: lastVisitedAt != null && thread.created_at > lastVisitedAt,
      author:
        authorMap[
        thread.author_id
        ] ?? {
          id:
            thread.author_id,
          name: 'Unknown',
          image: null,
        },
    }))

  return (
    <ClubView
      club={{
        ...club,
        creator: creator ?? {
          id:
            club.created_by,
          name: 'Unknown',
          image: null,
        },
      }}
      threads={
        enrichedThreads
      }
      viewerId={user.id}
      viewerName={viewerProfile?.name ?? 'Unknown'}
      viewerImage={viewerProfile?.image ?? null}
      isMember={
        membershipRow?.status ===
        'accepted'
      }
      isOwner={
        club.created_by ===
        user.id
      }
    />
  )
}
