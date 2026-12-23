'use client'

import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'

type BackButtonProps = {
  className?: string
  fallbackHref?: string
}

export default function BackButton({
  className,
  fallbackHref = '/discover',
}: BackButtonProps) {
  const router = useRouter()

  function handleBack() {
    router.push(fallbackHref)
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Back to discover"
      className={className}
    >
      <ChevronDown size={18} />
    </button>
  )
}
