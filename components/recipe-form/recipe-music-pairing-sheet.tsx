'use client'

import type { RefObject } from 'react'
import {
  Check,
  Pause,
  Play,
  X,
} from 'lucide-react'

import BottomSheet from '@/components/bottom-sheet'
import BobbingDots from '@/components/recipe-form/bobbing-dots'
import type { PairingDraft } from '@/components/recipe-form/types'

type MusicTrack = {
  id: string
  title: string
  artist: string
  artworkUrl: string
  previewUrl: string
  storeUrl: string
}

type Props = {
  open: boolean
  musicPairing: PairingDraft | null
  customMusicName: string
  searchQuery: string
  searchResults: MusicTrack[]
  loading: boolean
  playingPreviewId: string | null
  previewAudioRef: RefObject<HTMLAudioElement | null>

  onClose: () => void
  onClearPairing: () => void
  onSearchQueryChange: (value: string) => void
  onCustomMusicNameChange: (value: string) => void
  onTrackPicked: (track: MusicTrack) => void
  onTogglePreview: (id: string, url: string) => void
  onPreviewEnded: () => void
  onSubmitCustomMusic: () => void
}

export default function RecipeMusicPairingSheet({
  open,
  musicPairing,
  customMusicName,
  searchQuery,
  searchResults,
  loading,
  playingPreviewId,
  previewAudioRef,
  onClose,
  onClearPairing,
  onSearchQueryChange,
  onCustomMusicNameChange,
  onTrackPicked,
  onTogglePreview,
  onPreviewEnded,
  onSubmitCustomMusic,
}: Props) {
  return (
    <BottomSheet
      zIndexBase={70}
      open={open}
      onClose={onClose}
      title="Pick a song"
      minHeightVh={70}
    >
      <div className="flex flex-col gap-3 pb-2">
        {musicPairing && (
          <div className="flex items-center gap-2 self-start rounded-full bg-secondary py-1.5 pl-3 pr-1.5">
            {musicPairing.artworkUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={musicPairing.artworkUrl}
                alt=""
                className="size-6 rounded-full object-cover"
              />
            )}

            <span className="text-sm text-foreground">
              {musicPairing.label}
            </span>

            <button
              type="button"
              onClick={onClearPairing}
              aria-label="Clear music pairing"
              className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-card"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <input
          value={searchQuery}
          onChange={(event) =>
            onSearchQueryChange(event.target.value)
          }
          placeholder="Search a song or artist"
          autoFocus
          className="border-b border-border bg-transparent pb-2.5 text-[15px] font-light text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground"
        />

        <audio
          ref={previewAudioRef}
          onEnded={onPreviewEnded}
          className="hidden"
        />

        {loading ? (
          <BobbingDots className="px-2 py-1" />
        ) : searchQuery.trim() &&
          searchResults.length === 0 ? (
          <p className="px-1 text-sm text-muted-foreground">
            No previewable tracks found for that search.
          </p>
        ) : searchResults.length > 0 ? (
          <div className="flex flex-col gap-1">
            {searchResults.map((track) => {
              const selected =
                musicPairing?.label ===
                `${track.title} — ${track.artist}`

              return (
                <div
                  key={track.id}
                  className={`flex items-center gap-3 rounded-xl px-2 py-2 transition-colors ${selected
                    ? 'opacity-40 grayscale'
                    : 'hover:bg-secondary'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      onTogglePreview(
                        track.id,
                        track.previewUrl,
                      )
                    }
                    aria-label={
                      playingPreviewId === track.id
                        ? 'Pause preview'
                        : 'Play preview'
                    }
                    className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary"
                  >
                    {track.artworkUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={track.artworkUrl}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    )}

                    <span className="relative flex size-6 items-center justify-center rounded-full bg-black/50 text-white">
                      {playingPreviewId === track.id ? (
                        <Pause
                          size={12}
                          fill="currentColor"
                        />
                      ) : (
                        <Play
                          size={12}
                          fill="currentColor"
                        />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTrackPicked(track)}
                    disabled={selected}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-light text-foreground">
                      {track.title}
                    </p>

                    <p className="truncate text-xs text-muted-foreground">
                      {track.artist}
                    </p>
                  </button>

                  {selected && (
                    <Check
                      size={16}
                      className="shrink-0 text-foreground"
                    />
                  )}
                </div>
              )
            })}
          </div>
        ) : null}

        {/* <div>
          <h3 className="mb-2 text-xs font-light uppercase tracking-wide text-muted-foreground">
            Can&apos;t find it?
          </h3>

          <div className="flex items-center gap-2">
            <input
              value={customMusicName}
              onChange={(event) =>
                onCustomMusicNameChange(
                  event.target.value,
                )
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  onSubmitCustomMusic()
                }
              }}
              placeholder="Type your own"
              className="flex-1 border-b border-border bg-transparent pb-2.5 text-[15px] font-light text-foreground outline-none placeholder:text-muted-foreground focus:border-foreground"
            />

            <button
              type="button"
              onClick={onSubmitCustomMusic}
              disabled={!customMusicName.trim()}
              className="flex h-10 shrink-0 items-center justify-center rounded-full bg-foreground px-4 text-sm font-light text-background disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </div> */}
      </div>
    </BottomSheet>
  )
}
