'use client'

import { useState } from 'react'
import BottomSheet from '@/components/bottom-sheet'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import SavedEmptyState from '@/components/saved/saved-empty-state'
import SavedFolderBar from '@/components/saved/saved-folder-bar'
import SavedSlider from '@/components/saved/saved-slider'
import SavedTonight from '@/components/saved/saved-tonight'
import {
  ActionsSheet,
  CreateFolderSheet,
  DeleteFolderSheet,
  FolderSheet,
  OrganizeRecipeSheet,
  UnsaveRecipeSheet,
} from '@/components/saved/saved-sheets'
import { useSavedLibrary } from '@/lib/saved/use-saved-library'
import type {
  SavedGridProps,
  SavedItem,
} from '@/lib/saved/saved-types'

export default function SavedGrid(props: SavedGridProps) {
  const library = useSavedLibrary(props)

  const [folderSheetOpen, setFolderSheetOpen] = useState(false)
  const [moreItem, setMoreItem] = useState<SavedItem | null>(null)

  const [viewerRecipeId, setViewerRecipeId] = useState<
    string | null
  >(null)

  const [organizeItem, setOrganizeItem] =
    useState<SavedItem | null>(null)

  const [draftFolderIds, setDraftFolderIds] = useState<
    string[]
  >([])

  const [unsaveItem, setUnsaveItem] =
    useState<SavedItem | null>(null)

  const [createFolderOpen, setCreateFolderOpen] =
    useState(false)

  const [createFolderForSavedId, setCreateFolderForSavedId] =
    useState<string | null>(null)

  const [deleteFolderOpen, setDeleteFolderOpen] =
    useState(false)

  const [savingFolders, setSavingFolders] = useState(false)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [deletingFolder, setDeletingFolder] = useState(false)
  const [unsaving, setUnsaving] = useState(false)

  function openRecipe(item: SavedItem) {
    setViewerRecipeId(item.recipe.id)
  }

  function openOrganizer(item: SavedItem) {
    setMoreItem(null)
    setDraftFolderIds(
      library.getSavedRecipeFolderIds(item.id),
    )
    setOrganizeItem(item)
  }

  function requestUnsave(item: SavedItem) {
    setMoreItem(null)
    setUnsaveItem(item)
  }

  async function confirmUnsave() {
    if (!unsaveItem || unsaving) return

    setUnsaving(true)
    const removed =
      await library.removeSavedRecipe(unsaveItem)
    setUnsaving(false)

    if (removed) setUnsaveItem(null)
  }

  async function saveFolders() {
    if (!organizeItem || savingFolders) return

    setSavingFolders(true)
    const saved = await library.saveFolderMemberships(
      organizeItem.id,
      draftFolderIds,
    )
    setSavingFolders(false)

    if (saved) {
      setOrganizeItem(null)
      setDraftFolderIds([])
    }
  }

  function openCreateFolder(savedRecipeId?: string) {
    setCreateFolderForSavedId(savedRecipeId ?? null)
    setCreateFolderOpen(true)
  }

  async function submitCreateFolder(name: string) {
    setCreatingFolder(true)

    const folder = await library.createFolder(
      name,
      createFolderForSavedId ?? undefined,
    )

    setCreatingFolder(false)

    if (folder) {
      setCreateFolderOpen(false)
      setCreateFolderForSavedId(null)
      setOrganizeItem(null)
      setDraftFolderIds([])
    }
  }

  async function confirmDeleteFolder() {
    if (
      !library.selectedFolder ||
      deletingFolder
    ) {
      return
    }

    setDeletingFolder(true)
    const removed = await library.removeFolder(
      library.selectedFolder,
    )
    setDeletingFolder(false)

    if (removed) setDeleteFolderOpen(false)
  }

  const both =
    library.saved.some((item) => item.isUnlocked) &&
    library.saved.some((item) => !item.isUnlocked)

  // Out of this folder, still saved and still in any others.
  function takeOut(item: SavedItem) {
    setMoreItem(null)
    const others = library.getSavedRecipeFolderIds(item.id).filter((id) => id !== library.selectedFolderId)
    void library.saveFolderMemberships(item.id, others)
  }

  function togglePin(item: SavedItem) {
    setMoreItem(null)
    void library.togglePin(item)
  }

  return (
    <div className="relative flex min-h-full flex-col [container-type:inline-size]">
      <SavedFolderBar
        folders={library.folders}
        selectedFolderId={library.selectedFolderId}
        filter={library.filter}
        showLockWords={both}
        onSelectFolder={library.setSelectedFolderId}
        onFilter={library.setFilter}
        onCreateFolder={() => openCreateFolder()}
        onFolderOptions={() => setFolderSheetOpen(true)}
      />

      {library.visibleSaved.length === 0 ? (
        <SavedEmptyState
          totalSaved={library.saved.length}
          selectedFolder={library.selectedFolder}
          filter={library.filter}
          onShowAll={() => library.setSelectedFolderId(null)}
        />
      ) : library.selectedFolder ? (
        <SavedSlider
          key={library.selectedFolder.id}
          items={library.visibleSaved}
          onOpen={openRecipe}
          onMore={setMoreItem}
        />
      ) : (
        <SavedTonight
          items={library.visibleSaved}
          onOpen={openRecipe}
          onMore={setMoreItem}
        />
      )}

      <ActionsSheet
        item={moreItem}
        folder={library.selectedFolder}
        onClose={() => setMoreItem(null)}
        onTogglePin={togglePin}
        onMove={openOrganizer}
        onRemove={requestUnsave}
        onTakeOut={takeOut}
      />

      <FolderSheet
        folder={library.selectedFolder}
        open={folderSheetOpen}
        onClose={() => setFolderSheetOpen(false)}
        onCreate={() => {
          setFolderSheetOpen(false)
          openCreateFolder()
        }}
        onDelete={() => {
          setFolderSheetOpen(false)
          setDeleteFolderOpen(true)
        }}
      />

      <UnsaveRecipeSheet
        item={unsaveItem}
        busy={unsaving}
        onClose={() => {
          if (!unsaving) setUnsaveItem(null)
        }}
        onConfirm={confirmUnsave}
      />

      <DeleteFolderSheet
        folder={library.selectedFolder}
        open={deleteFolderOpen}
        busy={deletingFolder}
        onClose={() => {
          if (!deletingFolder) {
            setDeleteFolderOpen(false)
          }
        }}
        onConfirm={confirmDeleteFolder}
      />

      <OrganizeRecipeSheet
        item={organizeItem}
        folders={library.folders}
        selectedFolderIds={draftFolderIds}
        busy={savingFolders}
        onClose={() => {
          if (!savingFolders) {
            setOrganizeItem(null)
            setDraftFolderIds([])
          }
        }}
        onToggleFolder={(folderId) =>
          setDraftFolderIds((current) =>
            current.includes(folderId)
              ? current.filter((id) => id !== folderId)
              : [...current, folderId],
          )
        }
        onCreateFolder={() => {
          const savedRecipeId = organizeItem?.id
          setOrganizeItem(null)
          setDraftFolderIds([])

          if (savedRecipeId) {
            openCreateFolder(savedRecipeId)
          }
        }}
        onSave={saveFolders}
      />

      <CreateFolderSheet
        open={createFolderOpen}
        addingRecipe={Boolean(createFolderForSavedId)}
        busy={creatingFolder}
        onClose={() => {
          if (!creatingFolder) {
            setCreateFolderOpen(false)
            setCreateFolderForSavedId(null)
          }
        }}
        onSubmit={submitCreateFolder}
      />

      <BottomSheet
        open={Boolean(viewerRecipeId)}
        onClose={() => setViewerRecipeId(null)}
        page
      >
        {viewerRecipeId && (
          <RecipeSheetContent
            recipeId={viewerRecipeId}
            viewerId={props.userId}
            onBack={() => setViewerRecipeId(null)}
            onUnlock={library.markRecipeUnlocked}
          />
        )}
      </BottomSheet>
    </div>
  )
}
