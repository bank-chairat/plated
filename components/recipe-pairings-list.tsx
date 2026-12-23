'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { ChevronRight, Pause, Play } from 'lucide-react'

import { FACTS } from '@/components/recipe-parts'
import ProfileTriggerButton from '@/components/profile-trigger-button'

export type MatchedRecipe = {
  id: string
  title: string
  image: string | null
  user_id?: string
  ownerName?: string | null
  ownerHandle?: string | null
} | null

export type Pairing = {
  type: 'Side' | 'Drink' | 'Music'
  label: string
  matchedRecipe?: MatchedRecipe

  artist?: string
  artworkUrl?: string
  previewUrl?: string
  storeUrl?: string
}

type Props = {
  pairings: Pairing[]
  viewerId: string
  /** Leave out where there is nowhere to open it. */
  onOpenRecipe?: (recipeId: string) => void
  stopPropagation?: boolean
}

function formatOwnerLabel(
  pairing: Pairing,
): string | null {
  const recipe = pairing.matchedRecipe

  if (!recipe) {
    return null
  }

  const handle = recipe.ownerHandle?.trim()

  if (handle) {
    return handle.startsWith('@')
      ? handle
      : `@${handle}`
  }

  return recipe.ownerName?.trim() || null
}

function pictureOf(pairing: Pairing) {
  return pairing.type === 'Music' ? pairing.artworkUrl : pairing.matchedRecipe?.image
}

function PairingRow({ pairing, viewerId, onOpenRecipe }: { pairing: Pairing } & Pick<Props, 'viewerId' | 'onOpenRecipe'>) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)

  const recipe = pairing.matchedRecipe
  const owner = formatOwnerLabel(pairing)
  const image = pictureOf(pairing)

  function toggleMusic() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) audio.pause()
    else audio.play().catch(() => { })
    setPlaying(!playing)
  }

  const picture = (
    <span className="relative block size-16 overflow-hidden rounded-full bg-secondary">
      {image && <Image src={image} alt="" fill sizes="64px" className="object-cover" />}
    </span>
  )

  return (
    <li className="flex items-center gap-4 py-2">
      {recipe && onOpenRecipe ? (
        <button type="button" onClick={() => onOpenRecipe(recipe.id)} aria-label={`Open ${recipe.title}`} className="shrink-0">
          {picture}
        </button>
      ) : picture}

      <div className="min-w-0 flex-1">
        {recipe && onOpenRecipe ? (
          <button type="button" onClick={() => onOpenRecipe(recipe.id)} className="block max-w-full truncate text-left text-[15px] text-foreground">
            {pairing.label}
          </button>
        ) : (
          <p className="text-[15px] text-foreground">{pairing.label}</p>
        )}
        {owner && recipe?.user_id ? (
          <ProfileTriggerButton
            authorId={recipe.user_id}
            viewerId={viewerId}
            stopPropagation
            ariaLabel={`Open ${owner}'s profile`}
            className={`block max-w-full truncate text-left ${FACTS}`}
          >
            {owner}
          </ProfileTriggerButton>
        ) : (
          <p className={`truncate ${FACTS}`}>{pairing.artist ?? pairing.type}</p>
        )}
      </div>

      {pairing.type === 'Music' && pairing.previewUrl && (
        <>
          <audio ref={audioRef} src={pairing.previewUrl} onEnded={() => setPlaying(false)} className="hidden" />
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={playing ? 'Pause music preview' : 'Play music preview'}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border text-foreground"
          >
            {playing ? <Pause size={17} strokeWidth={1.5} /> : <Play size={17} strokeWidth={1.5} className="ml-0.5" />}
          </button>
        </>
      )}
      {pairing.type === 'Music' && pairing.storeUrl && (
        <a
          href={pairing.storeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${pairing.label} externally`}
          className="flex size-11 shrink-0 items-center justify-center text-muted-foreground"
        >
          <ChevronRight size={18} strokeWidth={1.5} />
        </a>
      )}
      {recipe && onOpenRecipe && <ChevronRight aria-hidden size={18} strokeWidth={1.5} className="shrink-0 text-muted-foreground" />}
    </li>
  )
}

export default function RecipePairingsList({ pairings, viewerId, onOpenRecipe, stopPropagation = false }: Props) {
  // A name with no picture says too little here, so those stay out.
  const shown = pairings.filter(pictureOf)
  if (shown.length === 0) return null

  return (
    <section onPointerDown={stopPropagation ? (event) => event.stopPropagation() : undefined}>
      <h2 className="mb-1 flex min-h-11 items-center font-serif text-2xl font-light tracking-tight text-foreground">Goes well with</h2>
      <ul>
        {shown.map((pairing, index) => (
          <PairingRow key={`${pairing.type}-${pairing.label}-${index}`} pairing={pairing} viewerId={viewerId} onOpenRecipe={onOpenRecipe} />
        ))}
      </ul>
    </section>
  )
}
