'use client'

import { useMemo, useState } from 'react'
import { useAppToast } from '@/components/app-toast'
import {
  addSavedRecipeToFolder,
  createSaveFolder,
  deleteSaveFolder,
  fetchMembershipsForSavedRecipe,
  replaceFolderMemberships,
  unsaveRecipe,
  updateSavedRecipePin,
} from '@/lib/saved/saved-library-service'
import type {
  FolderMembership,
  SaveFolder,
  SavedFilter,
  SavedGridProps,
  SavedItem,
} from '@/lib/saved/saved-types'

function sortPinnedFirst(items: SavedItem[]) {
  return [...items].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  )
}

export function useSavedLibrary({
  initialSaved,
  initialFolders,
  initialFolderMemberships,
  userId,
}: SavedGridProps) {
  const { showToast } = useAppToast()

  const [saved, setSaved] = useState(initialSaved)
  const [folders, setFolders] =
    useState<SaveFolder[]>(initialFolders)

  const [folderMemberships, setFolderMemberships] = useState<
    FolderMembership[]
  >(initialFolderMemberships)

  const [selectedFolderId, setSelectedFolderId] = useState<
    string | null
  >(null)

  const [filter, setFilter] = useState<SavedFilter>('all')

  const selectedFolder = useMemo(
    () =>
      selectedFolderId
        ? folders.find(
            (folder) => folder.id === selectedFolderId,
          ) ?? null
        : null,
    [folders, selectedFolderId],
  )

  const folderFilteredSaved = useMemo(() => {
    if (!selectedFolderId) return saved

    const folderSavedIds = new Set(
      folderMemberships
        .filter(
          (membership) =>
            membership.folderId === selectedFolderId,
        )
        .map((membership) => membership.savedRecipeId),
    )

    return saved.filter((item) =>
      folderSavedIds.has(item.id),
    )
  }, [folderMemberships, saved, selectedFolderId])

  const visibleSaved = useMemo(
    () =>
      folderFilteredSaved.filter((item) => {
        if (filter === 'unlocked') return item.isUnlocked
        if (filter === 'locked') return !item.isUnlocked
        return true
      }),
    [filter, folderFilteredSaved],
  )

  function getFolderRecipeCount(folderId: string) {
    const savedIds = new Set(saved.map((item) => item.id))

    return folderMemberships.filter(
      (membership) =>
        membership.folderId === folderId &&
        savedIds.has(membership.savedRecipeId),
    ).length
  }

  function getSavedRecipeFolderIds(savedRecipeId: string) {
    return folderMemberships
      .filter(
        (membership) =>
          membership.savedRecipeId === savedRecipeId,
      )
      .map((membership) => membership.folderId)
  }

  async function createFolder(
    name: string,
    savedRecipeId?: string,
  ) {
    const trimmedName = name.trim()

    if (!trimmedName) {
      showToast('Enter a folder name')
      return null
    }

    if (trimmedName.length > 40) {
      showToast(
        'Folder names can be up to 40 characters',
      )
      return null
    }

    if (
      folders.some(
        (folder) => folder.name.trim() === trimmedName,
      )
    ) {
      showToast(
        'You already have a folder with this exact name',
      )
      return null
    }

    try {
      const folder = await createSaveFolder(
        userId,
        trimmedName,
      )

      setFolders((current) => [...current, folder])

      if (savedRecipeId) {
        await addSavedRecipeToFolder(
          savedRecipeId,
          folder.id,
        )

        setFolderMemberships((current) => [
          ...current,
          {
            folderId: folder.id,
            savedRecipeId,
          },
        ])
      }

      setSelectedFolderId(folder.id)
      return folder
    } catch (error: any) {
      console.error('Failed to create save folder:', error)

      if (error?.code === '23505') {
        showToast(
          'You already have a folder with this exact name',
        )
        return null
      }

      showToast(
        'Could not create folder — please try again',
      )
      return null
    }
  }

  async function removeFolder(folder: SaveFolder) {
    try {
      await deleteSaveFolder(userId, folder.id)

      setFolders((current) =>
        current.filter((item) => item.id !== folder.id),
      )

      setFolderMemberships((current) =>
        current.filter(
          (membership) =>
            membership.folderId !== folder.id,
        ),
      )

      if (selectedFolderId === folder.id) {
        setSelectedFolderId(null)
      }

      showToast(`${folder.name} deleted`)
      return true
    } catch (error) {
      console.error('Failed to delete folder:', error)
      showToast(
        'Could not delete folder — please try again',
      )
      return false
    }
  }

  async function saveFolderMemberships(
    savedRecipeId: string,
    nextFolderIds: string[],
  ) {
    const existingFolderIds =
      getSavedRecipeFolderIds(savedRecipeId)

    try {
      await replaceFolderMemberships(
        savedRecipeId,
        existingFolderIds,
        nextFolderIds,
      )

      setFolderMemberships((current) => [
        ...current.filter(
          (membership) =>
            membership.savedRecipeId !== savedRecipeId,
        ),
        ...nextFolderIds.map((folderId) => ({
          folderId,
          savedRecipeId,
        })),
      ])

      showToast('Folders updated')
      return true
    } catch (error) {
      console.error(
        'Failed to update folder memberships:',
        error,
      )

      try {
        const refreshed =
          await fetchMembershipsForSavedRecipe(
            savedRecipeId,
          )

        setFolderMemberships((current) => [
          ...current.filter(
            (membership) =>
              membership.savedRecipeId !== savedRecipeId,
          ),
          ...refreshed,
        ])
      } catch (refreshError) {
        console.error(
          'Failed to refresh folder memberships:',
          refreshError,
        )
      }

      showToast(
        'Could not update folders — please try again',
      )
      return false
    }
  }

  async function togglePin(item: SavedItem) {
    const nextPinned = !item.pinned

    setSaved((current) =>
      sortPinnedFirst(
        current.map((savedItem) =>
          savedItem.id === item.id
            ? { ...savedItem, pinned: nextPinned }
            : savedItem,
        ),
      ),
    )

    try {
      await updateSavedRecipePin(
        userId,
        item.id,
        nextPinned,
      )
      return true
    } catch (error) {
      console.error('Failed to update pin status:', error)

      setSaved((current) =>
        sortPinnedFirst(
          current.map((savedItem) =>
            savedItem.id === item.id
              ? { ...savedItem, pinned: item.pinned }
              : savedItem,
          ),
        ),
      )

      showToast('Could not update pin — please try again')
      return false
    }
  }

  async function removeSavedRecipe(item: SavedItem) {
    const previousMemberships = folderMemberships.filter(
      (membership) =>
        membership.savedRecipeId === item.id,
    )

    setSaved((current) =>
      current.filter((savedItem) => savedItem.id !== item.id),
    )

    setFolderMemberships((current) =>
      current.filter(
        (membership) =>
          membership.savedRecipeId !== item.id,
      ),
    )

    try {
      await unsaveRecipe(
        userId,
        item.id,
        item.recipe.id,
      )
      return true
    } catch (error) {
      console.error('Failed to unsave recipe:', error)

      setSaved((current) =>
        sortPinnedFirst([...current, item]),
      )

      setFolderMemberships((current) => [
        ...current,
        ...previousMemberships.filter(
          (membership) =>
            !current.some(
              (currentMembership) =>
                currentMembership.folderId ===
                  membership.folderId &&
                currentMembership.savedRecipeId ===
                  membership.savedRecipeId,
            ),
        ),
      ])

      showToast('Could not remove — please try again')
      return false
    }
  }

  function markRecipeUnlocked(recipeId: string) {
    setSaved((current) =>
      current.map((item) =>
        item.recipe.id === recipeId
          ? { ...item, isUnlocked: true }
          : item,
      ),
    )
  }

  return {
    saved,
    folders,
    folderMemberships,
    selectedFolderId,
    selectedFolder,
    filter,
    folderFilteredSaved,
    visibleSaved,
    setSelectedFolderId,
    getFolderRecipeCount,
    getSavedRecipeFolderIds,
    createFolder,
    removeFolder,
    saveFolderMemberships,
    togglePin,
    removeSavedRecipe,
    markRecipeUnlocked,
    setFilter,
  }
}
