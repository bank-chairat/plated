import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getRefreshedProfile } from '@/lib/tokens-server'
import { computeMatchPercent } from '@/lib/match'
import SavedGrid from './saved-grid'

export default async function SavedPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const [
    profile,
    { data: savedRows },
    { data: unlockedRows },
    { data: pantryItems },
    { data: folderRows },
  ] = await Promise.all([
    getRefreshedProfile(supabase, user.id),

    supabase
      .from('saved_recipes')
      .select(
        `
          id,
          recipe_id,
          pinned,
          recipes(*)
        `,
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),

    supabase
      .from('unlocked_recipes')
      .select('recipe_id')
      .eq('user_id', user.id),

    supabase
      .from('pantry_items')
      .select('name')
      .eq('user_id', user.id),

    supabase
      .from('save_folders')
      .select('id, name, created_at, updated_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
  ])

  const rows = (savedRows ?? []) as any[]

  const authorIds = [
    ...new Set(
      rows
        .map((row) => row.recipes?.user_id)
        .filter(Boolean),
    ),
  ]

  const { data: authors } = authorIds.length
    ? await supabase
      .from('profiles')
      .select('id, name')
      .in('id', authorIds)
    : { data: [] }

  const authorMap = Object.fromEntries(
    (authors ?? []).map((author) => [author.id, author]),
  )

  const unlockedSet = new Set(
    (unlockedRows ?? []).map((row) => row.recipe_id),
  )

  // Recipes the viewer co-owns (accepted) among the ones saved here —
  // resolved as its own query since co-ownership now lives in a join
  // table rather than a single column on recipes.
  const savedRecipeIdsForOwnership = rows
    .filter((row) => row.recipes)
    .map((row) => row.recipes.id)
  const { data: viewerCoOwnedRows } = savedRecipeIdsForOwnership.length
    ? await supabase
      .from('recipe_co_owners')
      .select('recipe_id')
      .eq('user_id', user.id)
      .eq('status', 'accepted')
      .in('recipe_id', savedRecipeIdsForOwnership)
    : { data: [] as { recipe_id: string }[] }
  const viewerCoOwnedSet = new Set((viewerCoOwnedRows ?? []).map((r) => r.recipe_id))

  const saved = rows
    .filter((row) => row.recipes)
    .map((row) => {
      const isOwner =
        row.recipes.user_id === user.id || viewerCoOwnedSet.has(row.recipes.id)

      return {
        id: row.id,
        pinned: Boolean(row.pinned),

        recipe: {
          id: row.recipes.id,
          title: row.recipes.title,
          image: row.recipes.image,
          plate_image: row.recipes.plate_image ?? null,
          time_minutes: row.recipes.time_minutes,
          difficulty: row.recipes.difficulty,
          author:
            authorMap[row.recipes.user_id] ?? {
              id: row.recipes.user_id,
              name: 'Unknown',
            },
        },

        matchPercent: computeMatchPercent(
          row.recipes.ingredients ?? [],
          pantryItems ?? [],
        ),

        ingredientCount: (row.recipes.ingredients ?? []).length,

        isUnlocked:
          isOwner || unlockedSet.has(row.recipes.id),
      }
    })
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned),
    )

  const savedRecipeIds = saved.map((item) => item.id)

  const { data: membershipRows } = savedRecipeIds.length
    ? await supabase
      .from('save_folder_recipes')
      .select('folder_id, saved_recipe_id')
      .in('saved_recipe_id', savedRecipeIds)
    : { data: [] }

  const folders = (folderRows ?? []).map((folder) => ({
    id: folder.id,
    name: folder.name,
    createdAt: folder.created_at,
    updatedAt: folder.updated_at,
  }))

  const folderMemberships = (membershipRows ?? []).map(
    (membership) => ({
      folderId: membership.folder_id,
      savedRecipeId: membership.saved_recipe_id,
    }),
  )

  return (
    <SavedGrid
      initialSaved={saved}
      initialFolders={folders}
      initialFolderMemberships={folderMemberships}
      userId={user.id}
    />
  )
}
