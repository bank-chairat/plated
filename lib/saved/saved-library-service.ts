import { createClient } from '@/lib/supabase/client'
import type {
  FolderMembership,
  SaveFolder,
} from '@/lib/saved/saved-types'

export async function createSaveFolder(
  userId: string,
  name: string,
): Promise<SaveFolder> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('save_folders')
    .insert({
      user_id: userId,
      name,
    })
    .select('id, name, created_at, updated_at')
    .single()

  if (error) throw error
  if (!data) throw new Error('Folder creation returned no data.')

  return {
    id: data.id,
    name: data.name,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  }
}

export async function deleteSaveFolder(
  userId: string,
  folderId: string,
): Promise<void> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('save_folders')
    .delete()
    .eq('id', folderId)
    .eq('user_id', userId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'No folder was deleted. The request may have been blocked by RLS.',
    )
  }
}

export async function replaceFolderMemberships(
  savedRecipeId: string,
  existingFolderIds: string[],
  nextFolderIds: string[],
): Promise<void> {
  const supabase = createClient()

  const foldersToAdd = nextFolderIds.filter(
    (folderId) => !existingFolderIds.includes(folderId),
  )

  const foldersToRemove = existingFolderIds.filter(
    (folderId) => !nextFolderIds.includes(folderId),
  )

  if (foldersToAdd.length > 0) {
    const { error } = await supabase
      .from('save_folder_recipes')
      .insert(
        foldersToAdd.map((folderId) => ({
          folder_id: folderId,
          saved_recipe_id: savedRecipeId,
        })),
      )

    if (error) throw error
  }

  if (foldersToRemove.length > 0) {
    const { error } = await supabase
      .from('save_folder_recipes')
      .delete()
      .eq('saved_recipe_id', savedRecipeId)
      .in('folder_id', foldersToRemove)

    if (error) throw error
  }
}

export async function addSavedRecipeToFolder(
  savedRecipeId: string,
  folderId: string,
): Promise<void> {
  const supabase = createClient()

  const { error } = await supabase
    .from('save_folder_recipes')
    .insert({
      folder_id: folderId,
      saved_recipe_id: savedRecipeId,
    })

  if (error) throw error
}

export async function fetchMembershipsForSavedRecipe(
  savedRecipeId: string,
): Promise<FolderMembership[]> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('save_folder_recipes')
    .select('folder_id, saved_recipe_id')
    .eq('saved_recipe_id', savedRecipeId)

  if (error) throw error

  return (data ?? []).map((row) => ({
    folderId: row.folder_id,
    savedRecipeId: row.saved_recipe_id,
  }))
}

export async function updateSavedRecipePin(
  userId: string,
  savedRecipeId: string,
  pinned: boolean,
): Promise<void> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('saved_recipes')
    .update({ pinned })
    .eq('id', savedRecipeId)
    .eq('user_id', userId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'No saved recipe was updated. The request may have been blocked by RLS.',
    )
  }
}

export async function unsaveRecipe(
  userId: string,
  savedRecipeId: string,
  recipeId: string,
): Promise<void> {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('saved_recipes')
    .delete()
    .eq('id', savedRecipeId)
    .eq('user_id', userId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'No saved recipe was removed. The request may have been blocked by RLS.',
    )
  }

  const { error: unlockError } = await supabase
    .from('unlocked_recipes')
    .delete()
    .eq('user_id', userId)
    .eq('recipe_id', recipeId)

  if (unlockError) {
    console.error(
      'The recipe was unsaved, but its unlock record could not be removed:',
      unlockError,
    )
  }
}
