'use client'

import type {
  ChangeEvent,
  RefObject,
} from 'react'
import Image from 'next/image'
import {
  Camera,
  Repeat,
  Trash2,
} from 'lucide-react'

import SwipeableRow from '@/components/swipeable-row'
import type { GalleryPhoto } from '@/components/recipe-form/types'

type Props = {
  galleryFiles: GalleryPhoto[]
  frontGalleryIndex: number
  maxGalleryPhotos: number
  galleryInputRef: RefObject<HTMLInputElement | null>

  onFrontGalleryIndexChange: (index: number) => void
  onOpenGalleryPicker: (replaceId?: string | null) => void
  onRemoveGalleryPhoto: (id: string) => void
  onGalleryFileSelect: (
    event: ChangeEvent<HTMLInputElement>,
  ) => void
}

export default function RecipePhotoGalleryEditor({
  galleryFiles,
  frontGalleryIndex,
  maxGalleryPhotos,
  galleryInputRef,
  onFrontGalleryIndexChange,
  onOpenGalleryPicker,
  onRemoveGalleryPhoto,
  onGalleryFileSelect,
}: Props) {
  return (
    <section>
      {galleryFiles.length === 0 ? (
        <button
          type="button"
          onClick={() => onOpenGalleryPicker()}
          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1.5 rounded-2xl bg-secondary text-muted-foreground"
        >
          <Camera size={24} />

          <span className="text-sm font-medium">
            Add photos
          </span>
        </button>
      ) : (
        <GalleryStack
          galleryFiles={galleryFiles}
          frontGalleryIndex={frontGalleryIndex}
          onFrontGalleryIndexChange={
            onFrontGalleryIndexChange
          }
          onOpenGalleryPicker={onOpenGalleryPicker}
          onRemoveGalleryPhoto={onRemoveGalleryPhoto}
        />
      )}

      {galleryFiles.length > 0 &&
        galleryFiles.length < maxGalleryPhotos && (
          <button
            type="button"
            onClick={() => onOpenGalleryPicker()}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full border border-border py-2.5 text-sm font-medium text-muted-foreground"
          >
            <Camera size={16} />

            Add another photo
          </button>
        )}

      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={onGalleryFileSelect}
        className="hidden"
      />
    </section>
  )
}

type GalleryStackProps = {
  galleryFiles: GalleryPhoto[]
  frontGalleryIndex: number
  onFrontGalleryIndexChange: (index: number) => void
  onOpenGalleryPicker: (replaceId?: string | null) => void
  onRemoveGalleryPhoto: (id: string) => void
}

function GalleryStack({
  galleryFiles,
  frontGalleryIndex,
  onFrontGalleryIndexChange,
  onOpenGalleryPicker,
  onRemoveGalleryPhoto,
}: GalleryStackProps) {
  const count = galleryFiles.length

  const orderedIndices = Array.from(
    { length: count },
    (_, index) => (frontGalleryIndex + index) % count,
  )

  const frontPhoto = galleryFiles[orderedIndices[0]]

  function advance() {
    onFrontGalleryIndexChange(
      (frontGalleryIndex + 1) % count,
    )
  }

  const backLevels = [
    {
      rotate: 6,
      x: 14,
      y: -16,
      scale: 0.96,
    },
    {
      rotate: -10,
      x: -16,
      y: -30,
      scale: 0.92,
    },
  ]

  return (
    <div className={`relative pb-6 ${count > 1 ? 'pt-8' : ''}`}>
      {orderedIndices.slice(1).map((photoIndex, level) => {
        const photo = galleryFiles[photoIndex]
        const style =
          backLevels[level % backLevels.length]

        return (
          <button
            key={photo.id}
            type="button"
            onClick={advance}
            aria-label="Show next photo"
            style={{
              zIndex: 10 - level,
              transform: `translate(${style.x}px, ${style.y}px) rotate(${style.rotate}deg) scale(${style.scale})`,
            }}
            className="absolute inset-x-0 top-8 aspect-[4/3] overflow-hidden rounded-2xl shadow-lg transition-transform duration-300"
          >
            <Image
              src={photo.preview}
              alt=""
              fill
              className="object-cover"
            />
          </button>
        )
      })}

      <div className="relative z-20">
        <SwipeableRow
          onSwipeRight={() =>
            onOpenGalleryPicker(frontPhoto.id)
          }
          onSwipeLeft={() =>
            onRemoveGalleryPhoto(frontPhoto.id)
          }
          rightLabel="Change photo"
          leftLabel="Remove photo"
          rightStampLabel="Edit"
          leftStampLabel="Discard"
          stampClassName="border-white text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
        >
          <div
            className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl shadow-lg transition-transform duration-300 ${count > 1 ? '-rotate-2' : ''
              }`}
          >
            <Image
              src={frontPhoto.preview}
              alt=""
              fill
              className="object-cover"
              draggable={false}
            />

            {count > 1 && (
              <button
                type="button"
                onClick={advance}
                aria-label="Show next photo"
                className="absolute inset-0"
              />
            )}

            <div className="absolute right-2 top-2 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onOpenGalleryPicker(frontPhoto.id)
                }
                aria-label="Change photo"
                className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition-colors hover:bg-black/60"
              >
                <Repeat size={16} />
              </button>

              <button
                type="button"
                onClick={() =>
                  onRemoveGalleryPhoto(frontPhoto.id)
                }
                aria-label="Remove photo"
                className="flex size-9 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur transition-colors hover:bg-black/60"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </SwipeableRow>
      </div>
    </div>
  )
}
