import Image from 'next/image'
import { FACTS, SECTION_TITLE } from '@/components/recipe-parts'
import { PHOTO_ROW, photoItem, photoSize } from '@/components/recipe-photo-gallery'
import type { GalleryPhoto, PairingDraft } from '@/components/recipe-form/types'

const ADD = 'flex min-h-11 items-center text-left text-[15px] font-light text-muted-foreground'

/** What goes with it: another dish, and a song. */
export function PairingsEditor({ side, song, onPickSide, onPickSong, onRemoveSide, onRemoveSong }: {
  side: PairingDraft | null
  song: PairingDraft | null
  onPickSide: () => void
  onPickSong: () => void
  onRemoveSide: () => void
  onRemoveSong: () => void
}) {
  const row = (pairing: PairingDraft, picture: string | null | undefined, small: string, onPick: () => void, onRemove: () => void) => (
    <li className="flex items-center gap-4 py-2">
      <button type="button" onClick={onPick} className="flex min-w-0 flex-1 items-center gap-4 text-left">
        <span className="relative block size-16 shrink-0 overflow-hidden rounded-full bg-secondary">{picture && <Image src={picture} alt="" fill className="object-cover" />}</span>
        <span className="min-w-0">
          <span className="block truncate text-[15px] text-foreground">{pairing.label}</span>
          <span className={`block truncate ${FACTS}`}>{small}</span>
        </span>
      </button>
      <button type="button" onClick={onRemove} className="h-11 shrink-0 text-[15px] font-light text-muted-foreground">remove</button>
    </li>
  )
  return (
    <section>
      <h2 className={`mb-1 flex min-h-11 items-center ${SECTION_TITLE}`}>Goes well with</h2>
      <ul>
        {side && row(side, side.matchedRecipe?.image, side.matchedRecipe?.ownerName ?? 'Side', onPickSide, onRemoveSide)}
        {song && row(song, song.artworkUrl, song.artist ?? 'Song', onPickSong, onRemoveSong)}
      </ul>
      <div className="flex gap-6">
        {!side && <button type="button" onClick={onPickSide} className={ADD}>Pick a dish</button>}
        {!song && <button type="button" data-needs-network onClick={onPickSong} className={ADD}>Pick a song</button>}
      </div>
    </section>
  )
}

/** Extra photos, shown on the recipe under everything else. */
export function PhotosEditor({ photos, max, inputRef, onPick, onAdd, onReplace, onRemove }: {
  photos: GalleryPhoto[]
  max: number
  inputRef: React.RefObject<HTMLInputElement | null>
  onPick: (event: React.ChangeEvent<HTMLInputElement>) => void
  onAdd: () => void
  onReplace: (id: string) => void
  onRemove: (id: string) => void
}) {
  return (
    <section>
      <h2 className={`mb-1 flex min-h-11 items-center ${SECTION_TITLE}`}>More photos</h2>
      <input ref={inputRef} type="file" accept="image/*" onChange={onPick} className="hidden" />
      {photos.length > 0 && (
        <ul className={PHOTO_ROW}>
          {photos.map((photo) => (
            <li key={photo.id} className={photoItem(photos.length)}>
              <button type="button" onClick={() => onReplace(photo.id)} aria-label="Change this photo" className={photoSize(photos.length)}>
                <Image src={photo.preview} alt="" fill className="object-cover" />
              </button>
              <button type="button" onClick={() => onRemove(photo.id)} className="h-11 text-[15px] font-light text-muted-foreground">remove</button>
            </li>
          ))}
        </ul>
      )}
      {photos.length < max && <button type="button" onClick={onAdd} className={ADD}>{photos.length === 0 ? 'Add a few, like a close-up or a step' : 'Add another'}</button>}
    </section>
  )
}
