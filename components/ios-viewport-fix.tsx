'use client'

import { useEffect } from 'react'

export default function IosViewportFix() {
  useEffect(() => {
    const fix = () => {
      window.scrollTo(0, 1)
      requestAnimationFrame(() => window.scrollTo(0, 0))
    }
    fix()
    window.addEventListener('load', fix)
    return () => window.removeEventListener('load', fix)
  }, [])

  return null
}
