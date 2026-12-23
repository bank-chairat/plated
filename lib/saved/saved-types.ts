export type SavedItem = {
  id: string
  pinned: boolean
  recipe: {
    id: string
    title: string
    image: string
    /** Optional square crop, centred on the dish. Shown round. */
    plate_image?: string | null
    time_minutes: number
    difficulty: string
    author: {
      id: string
      name: string
    }
  }
  matchPercent: number
  ingredientCount: number
  isUnlocked: boolean
}

export type SaveFolder = {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

export type FolderMembership = {
  folderId: string
  savedRecipeId: string
}

export type SavedFilter = 'all' | 'unlocked' | 'locked'

export type SavedGridProps = {
  initialSaved: SavedItem[]
  initialFolders: SaveFolder[]
  initialFolderMemberships: FolderMembership[]
  userId: string
}
