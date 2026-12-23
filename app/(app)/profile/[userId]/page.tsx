import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { computeMatchPercent } from '@/lib/match'
import ProfileView from './profile-view'

type Props = {
  params: Promise<{
    userId: string
  }>
}

export default async function ProfilePage({
  params,
}: Props) {
  const { userId } = await params

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  // A profile's recipe grid needs rows it owns outright, plus rows it
  // was invited into and has accepted.
  const { data: acceptedCoOwnedRecipeIds } =
    await supabase
      .from('recipe_co_owners')
      .select('recipe_id')
      .eq('user_id', userId)
      .eq('status', 'accepted')

  const coOwnedRecipeIds = (
    acceptedCoOwnedRecipeIds ?? []
  ).map((row) => row.recipe_id)

  const [
    { data: profile },
    { data: recipes },
    { data: badges },
    { data: viewerPantry },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, name, handle, bio, image, level, tokens, is_premium, cancel_at, created_at',
      )
      .eq('id', userId)
      .single(),

    supabase
      .from('recipes')
      .select('*')
      .or(
        coOwnedRecipeIds.length > 0
          ? `user_id.eq.${userId},id.in.(${coOwnedRecipeIds.join(',')})`
          : `user_id.eq.${userId}`,
      )
      .order('grid_order', {
        ascending: true,
        nullsFirst: false,
      })
      .order('created_at', {
        ascending: false,
      }),

    supabase
      .from('user_badges')
      .select('id, label')
      .eq('user_id', userId),

    supabase
      .from('pantry_items')
      .select('name')
      .eq('user_id', user.id),
  ])

  const recipesWithMatch = (recipes ?? []).map(
    (recipe) => ({
      ...recipe,
      match_percent: computeMatchPercent(
        recipe.ingredients ?? [],
        viewerPantry ?? [],
      ),
    }),
  )

  // Total saves across all this user's recipes.
  const recipeIds = recipesWithMatch.map(
    (recipe) => recipe.id,
  )

  let totalSaves = 0

  if (recipeIds.length > 0) {
    const { count } = await supabase
      .from('saved_recipes')
      .select('id', {
        count: 'exact',
        head: true,
      })
      .in('recipe_id', recipeIds)

    totalSaves = count ?? 0
  }

  // Notifications only matter on the viewer's own profile.
  let notifications: {
    id: string
    read: boolean
    created_at: string
    type: string

    cookId: string | null

    recipeId: string | null
    recipeTitle: string | null
    recipeImage: string | null
    recipePlate: string | null

    clubId: string | null
    clubTitle: string | null
    clubImage: string | null
    clubSlug: string | null

    actorName: string
    actorImage: string | null

    rating: number | null
    comment: string | null

    invitePending: boolean | null
  }[] = []

  if (user.id === userId) {
    const { data: rawNotifs } = await supabase
      .from('notifications')
      .select(
        'id, read, created_at, type, actor_id, recipe_id, review_id, cook_id, club_id, thread_id',
      )
      .eq('user_id', userId)
      .order('created_at', {
        ascending: false,
      })
      .limit(50)

    if (
      rawNotifs &&
      rawNotifs.length > 0
    ) {
      const actorIds = [
        ...new Set(
          rawNotifs
            .map(
              (notification) =>
                notification.actor_id,
            )
            .filter(Boolean),
        ),
      ]

      const notifRecipeIds = [
        ...new Set(
          rawNotifs
            .map(
              (notification) =>
                notification.recipe_id,
            )
            .filter(Boolean),
        ),
      ]

      const reviewIds = [
        ...new Set(
          rawNotifs
            .map(
              (notification) =>
                notification.review_id,
            )
            .filter(Boolean),
        ),
      ]

      const recipeInviteIds = [
        ...new Set(
          rawNotifs
            .filter(
              (notification) =>
                notification.type ===
                'recipe_collab_invite',
            )
            .map(
              (notification) =>
                notification.recipe_id,
            )
            .filter(Boolean),
        ),
      ]

      const cookInviteIds = [
        ...new Set(
          rawNotifs
            .filter(
              (notification) =>
                notification.type ===
                'cook_collab_invite',
            )
            .map(
              (notification) =>
                notification.cook_id,
            )
            .filter(Boolean),
        ),
      ]

      const clubInviteIds = [
        ...new Set(
          rawNotifs
            .filter(
              (notification) =>
                notification.type ===
                'club_invite',
            )
            .map(
              (notification) =>
                notification.club_id,
            )
            .filter(Boolean),
        ),
      ]

      const threadCommentIds = [
        ...new Set(
          rawNotifs
            .filter((notification) => notification.type === 'thread_comment')
            .map((notification) => notification.thread_id)
            .filter(Boolean),
        ),
      ]

      // Club title/image/slug are needed for both club_invite rows and
      // thread_comment rows (the latter's club_id was set directly by
      // the notify_thread_comment_participants trigger) — one combined
      // id list rather than two separate club fetches.
      const clubDataIds = [
        ...new Set([
          ...clubInviteIds,
          ...rawNotifs
            .filter((notification) => notification.type === 'thread_comment')
            .map((notification) => notification.club_id)
            .filter(Boolean),
        ]),
      ]

      const [
        { data: actorProfiles },
        { data: notifRecipes },
        { data: reviews },
        { data: recipeInviteRows },
        { data: cookInviteRows },
        { data: notificationClubs },
        { data: clubInviteRows },
        { data: notifThreads },
      ] = await Promise.all([
        actorIds.length > 0
          ? supabase
            .from('profiles')
            .select(
              'id, name, image',
            )
            .in('id', actorIds)
          : Promise.resolve({
            data: [] as {
              id: string
              name: string | null
              image: string | null
            }[],
          }),

        notifRecipeIds.length > 0
          ? supabase
            .from('recipes')
            .select('*')
            .in(
              'id',
              notifRecipeIds,
            )
          : Promise.resolve({
            data: [] as {
              id: string
              title: string
              image: string | null
              plate_image?: string | null
            }[],
          }),

        reviewIds.length > 0
          ? supabase
            .from('reviews')
            .select(
              'id, rating, comment',
            )
            .in('id', reviewIds)
          : Promise.resolve({
            data: [] as {
              id: string
              rating:
              | number
              | null
              comment:
              | string
              | null
            }[],
          }),

        recipeInviteIds.length > 0
          ? supabase
            .from(
              'recipe_co_owners',
            )
            .select(
              'recipe_id, status',
            )
            .eq(
              'user_id',
              userId,
            )
            .in(
              'recipe_id',
              recipeInviteIds,
            )
          : Promise.resolve({
            data: [] as {
              recipe_id: string
              status: string
            }[],
          }),

        cookInviteIds.length > 0
          ? supabase
            .from(
              'cook_co_owners',
            )
            .select(
              'cook_id, status',
            )
            .eq(
              'user_id',
              userId,
            )
            .in(
              'cook_id',
              cookInviteIds,
            )
          : Promise.resolve({
            data: [] as {
              cook_id: string
              status: string
            }[],
          }),

        clubDataIds.length > 0
          ? supabase
            .from('clubs')
            .select(
              'id, title, image, slug',
            )
            .in(
              'id',
              clubDataIds,
            )
          : Promise.resolve({
            data: [] as {
              id: string
              title: string
              image: string | null
              slug: string
            }[],
          }),

        clubInviteIds.length > 0
          ? supabase
            .from(
              'club_members',
            )
            .select(
              'club_id, status',
            )
            .eq(
              'user_id',
              userId,
            )
            .in(
              'club_id',
              clubInviteIds,
            )
          : Promise.resolve({
            data: [] as {
              club_id: string
              status: string
            }[],
          }),

        threadCommentIds.length > 0
          ? supabase
            .from('club_threads')
            .select('id, title')
            .in('id', threadCommentIds)
          : Promise.resolve({
            data: [] as {
              id: string
              title: string
            }[],
          }),
      ])

      const profileMap =
        Object.fromEntries(
          (
            actorProfiles ?? []
          ).map((profile) => [
            profile.id,
            {
              name:
                profile.name ??
                'Someone',
              image:
                profile.image as
                | string
                | null,
            },
          ]),
        )

      const recipeMap =
        Object.fromEntries(
          (
            notifRecipes ?? []
          ).map((recipe) => [
            recipe.id,
            {
              title:
                recipe.title,
              image:
                recipe.image,
              plate: recipe.plate_image ?? null,
            },
          ]),
        )

      const reviewMap =
        Object.fromEntries(
          (reviews ?? []).map(
            (review) => [
              review.id,
              {
                rating:
                  review.rating,
                comment:
                  review.comment,
              },
            ],
          ),
        )

      const clubMap =
        Object.fromEntries(
          (
            notificationClubs ??
            []
          ).map((club) => [
            club.id,
            {
              title: club.title,
              image: club.image,
              slug: club.slug,
            },
          ]),
        )

      const threadMap = Object.fromEntries(
        (notifThreads ?? []).map((thread) => [thread.id, thread]),
      )

      const recipeInviteStatusMap =
        Object.fromEntries(
          (
            recipeInviteRows ??
            []
          ).map((row) => [
            row.recipe_id,
            row.status,
          ]),
        )

      const cookInviteStatusMap =
        Object.fromEntries(
          (
            cookInviteRows ??
            []
          ).map((row) => [
            row.cook_id,
            row.status,
          ]),
        )

      const clubInviteStatusMap =
        Object.fromEntries(
          (
            clubInviteRows ??
            []
          ).map((row) => [
            row.club_id,
            row.status,
          ]),
        )

      notifications =
        rawNotifs.map(
          (notification) => {
            let invitePending:
              | boolean
              | null = null

            if (
              notification.type ===
              'recipe_collab_invite'
            ) {
              invitePending =
                notification.recipe_id
                  ? recipeInviteStatusMap[
                  notification
                    .recipe_id
                  ] ===
                  'pending'
                  : false
            } else if (
              notification.type ===
              'cook_collab_invite'
            ) {
              invitePending =
                notification.cook_id
                  ? cookInviteStatusMap[
                  notification
                    .cook_id
                  ] ===
                  'pending'
                  : false
            } else if (
              notification.type ===
              'club_invite'
            ) {
              invitePending =
                notification.club_id
                  ? clubInviteStatusMap[
                  notification
                    .club_id
                  ] ===
                  'pending'
                  : false
            }

            const recipe =
              notification.recipe_id
                ? recipeMap[
                notification
                  .recipe_id
                ]
                : null

            const club =
              notification.club_id
                ? clubMap[
                notification
                  .club_id
                ]
                : null

            const thread = notification.thread_id ? threadMap[notification.thread_id] : null

            const review =
              notification.review_id
                ? reviewMap[
                notification
                  .review_id
                ]
                : null

            return {
              id:
                notification.id,

              read:
                notification.read ??
                false,

              created_at:
                notification.created_at,

              type:
                notification.type ??
                'review',

              cookId:
                notification.cook_id ??
                null,

              recipeId:
                notification.recipe_id ??
                null,

              recipeTitle:
                recipe?.title ??
                null,

              recipeImage:
                recipe?.image ??
                null,

              recipePlate: recipe?.plate ?? null,

              clubId:
                notification.club_id ??
                null,

              clubTitle:
                club?.title ??
                null,

              clubImage:
                club?.image ??
                null,

              clubSlug:
                club?.slug ??
                null,

              threadId:
                notification.thread_id ?? null,

              threadTitle:
                thread?.title ?? null,

              actorName:
                profileMap[
                  notification.actor_id
                ]?.name ??
                'Someone',

              actorImage:
                profileMap[
                  notification.actor_id
                ]?.image ??
                null,

              rating:
                review?.rating ??
                null,

              comment:
                review?.comment ??
                null,

              invitePending,
            }
          },
        )
    }
  }

  return (
    <ProfileView
      profile={profile}
      badges={badges ?? []}
      recipes={recipesWithMatch}
      totalSaves={totalSaves}
      isOwn={
        user.id === userId
      }
      authUser={user}
      notifications={
        notifications
      }
    />
  )
}
