'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

/** 
 * Unlike BackButton (which always goes to a fixed fallbackHref), this uses
 * router.back() — /privacy and /terms are linked from more than one place
 * (About screen today, possibly a signup footer or elsewhere later), so
 * there's no single correct "back" destination to hardcode.
 */
export default function LegalBackButton() {
  const router = useRouter()

  return (
    <button
      type="button"
      onClick={() => router.back()}
      aria-label="Back"
      className="size-8 flex items-center justify-center rounded-full text-muted-foreground hover:bg-secondary transition-colors"
    >
      <ArrowLeft size={18} />
    </button>
  )
}
