'use client'

import { useState } from 'react'
import Image from 'next/image'
import { getIngredientImage, DEFAULT_INGREDIENT_IMAGE } from '@/lib/ingredient-images'

type Props = {
  name: string
  /** Tailwind size classes for the circle, e.g. "size-12". Defaults to
   * the grocery/pantry row size. */
  className?: string
}

/** Circular ingredient photo, keyword-matched from the name, with a
 * same-size default image fallback — both for names with no match and
 * for the rare case a matched file doesn't actually exist yet. */
export default function IngredientThumb({ name, className = 'size-12' }: Props) {
  const { src } = getIngredientImage(name)
  const [failed, setFailed] = useState(false)

  return (
    <div className={`relative shrink-0 rounded-full overflow-hidden bg-secondary ${className}`}>
      <Image
        src={failed ? DEFAULT_INGREDIENT_IMAGE : src}
        alt=""
        fill
        sizes="48px"
        draggable={false}
        className="object-cover"
        onError={() => setFailed(true)}
      />
    </div>
  )
}
