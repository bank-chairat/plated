import Image from 'next/image'
import Ceramic from '@/components/ceramic'
import { PlateShade, usePlateIsLight } from '@/components/recipe-parts'

/** The same plate as on the finished recipe. Empty until there's a photo. */
export default function RecipePlateEditor({ plateRef, preview, inputRef, onPick }: { plateRef: React.RefObject<HTMLSpanElement | null>; preview: string | null; inputRef: React.RefObject<HTMLInputElement | null>; onPick: (event: React.ChangeEvent<HTMLInputElement>) => void }) {
  const isLight = usePlateIsLight(plateRef, preview ?? undefined)
  return (
    <div className="relative -mx-6 h-[67cqw] w-[100cqw] shrink-0">
      <button type="button" onClick={() => inputRef.current?.click()} aria-label={preview ? 'Change the photo' : 'Add a photo'} className="block size-full">
        <span ref={plateRef} data-light={!preview || isLight || undefined} className="absolute left-[-3.5cqw] top-[-40cqw] block aspect-square w-[107cqw]">
          {preview ? (
            <span className="relative block size-full overflow-hidden rounded-full bg-secondary shadow-[0_18px_40px_rgba(0,0,0,0.14)]">
              <Image src={preview} alt="" fill className="object-cover" />
              <PlateShade show={!isLight} />
            </span>
          ) : (
            <Ceramic className="size-full" />
          )}
        </span>
        {!preview && <span className="absolute inset-x-0 top-[31cqw] text-center font-serif text-2xl font-light tracking-tight text-foreground">Add a photo</span>}
      </button>
      <input ref={inputRef} type="file" accept="image/*" onChange={onPick} className="hidden" />
    </div>
  )
}
