import Image from 'next/image'
import { SECTION_TITLE } from '@/components/recipe-parts'

/** A row of big photos you swipe through. A single one fills the width. */
export const PHOTO_ROW = '-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-2.5 overflow-x-auto overscroll-x-contain px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
export const photoSize = (count: number) => `relative block w-full overflow-hidden rounded-[1.75rem] bg-secondary ${count > 1 ? 'aspect-[4/5]' : 'aspect-[4/3]'}`
export const photoItem = (count: number) => `shrink-0 snap-start ${count > 1 ? 'w-[77%]' : 'w-full'}`

type Props = {
  images: string[]
  title: string
  /** Leave empty where the photos need no title of their own. */
  heading?: string
}

export default function RecipePhotoGallery({ images, title, heading = 'More photos' }: Props) {
  if (!images || images.length === 0) return null

  return (
    // Swiping the photos should not also swipe the page they are on.
    <section onPointerDown={(event) => event.stopPropagation()}>
      {heading && <h2 className={`mb-1 flex min-h-11 items-center ${SECTION_TITLE}`}>{heading}</h2>}
      <ul className={PHOTO_ROW}>
        {images.map((image, i) => (
          <li key={image} className={photoItem(images.length)}>
            <span className={photoSize(images.length)}>
              <Image src={image} alt={`${title}, photo ${i + 1}`} fill draggable={false} className="object-cover" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
