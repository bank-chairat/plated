'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { X, ScanLine } from 'lucide-react'

type Props = {
  onDetected: (code: string) => void
  onClose: () => void
}

// Fullscreen camera view for scanning a product barcode (or QR code —
// html5-qrcode handles both the same way). This is a plain web-app
// camera stream via getUserMedia under the hood, which is what's
// realistic to build right now — once this becomes a wrapped mobile
// app, the exact same component still works inside a webview, so
// nothing here is throwaway when that happens.
export default function BarcodeScanner({ onDetected, onClose }: Props) {
  const elementId = useId().replace(/:/g, '-')
  const containerRef = useRef<HTMLDivElement>(null)
  // Guards against the success callback firing more than once (some
  // devices report the same code across a few consecutive frames) and
  // against calling onDetected after the scanner's already stopping.
  const detectedRef = useRef(false)
  const [status, setStatus] = useState<'starting' | 'scanning' | 'denied' | 'unsupported'>(
    'starting',
  )

  useEffect(() => {
    let cancelled = false
    // html5-qrcode touches `document`/`navigator.mediaDevices` at import
    // time in a couple of places, so it's loaded dynamically here rather
    // than as a top-level import — keeps this component safe to render
    // in any environment without a camera-capable navigator object.
    let scanner: import('html5-qrcode').Html5Qrcode | null = null

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported')
        return
      }

      const { Html5Qrcode } = await import('html5-qrcode')
      if (cancelled) return

      scanner = new Html5Qrcode(elementId, { verbose: false })

      try {
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 160 } },
          (decodedText) => {
            if (detectedRef.current) return
            detectedRef.current = true
            onDetected(decodedText)
          },
          // Fires continuously while no code is in frame — expected, not
          // an error worth surfacing.
          () => { },
        )
        if (!cancelled) setStatus('scanning')
      } catch (err) {
        console.error('Could not start camera scanner:', err)
        if (!cancelled) setStatus('denied')
      }
    }

    start()

    return () => {
      cancelled = true
      if (scanner) {
        scanner.stop().catch(() => {
          // Already stopped/never started — fine to ignore.
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <span className="text-sm font-medium text-white">Scan a barcode</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close scanner"
          className="flex size-9 items-center justify-center rounded-full bg-white/10 text-white"
        >
          <X size={18} />
        </button>
      </div>

      <div className="relative flex-1">
        <div id={elementId} ref={containerRef} className="absolute inset-0 [&_video]:size-full [&_video]:object-cover" />

        {status === 'starting' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-sm text-white/70">Starting camera...</span>
          </div>
        )}

        {status === 'denied' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-8 text-center">
            <ScanLine size={28} className="text-white/50" />
            <p className="text-sm text-white/80">
              Couldn&apos;t access your camera. Check your browser&apos;s camera permission for this
              site and try again.
            </p>
          </div>
        )}

        {status === 'unsupported' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-8 text-center">
            <ScanLine size={28} className="text-white/50" />
            <p className="text-sm text-white/80">
              Camera scanning isn&apos;t supported in this browser.
            </p>
          </div>
        )}

        {status === 'scanning' && (
          <div className="pointer-events-none absolute inset-x-10 top-1/2 h-40 -translate-y-1/2 rounded-2xl border-2 border-white/80" />
        )}
      </div>

      <p className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 text-center text-xs text-white/60">
        Line up a barcode inside the frame
      </p>
    </div>
  )
}
