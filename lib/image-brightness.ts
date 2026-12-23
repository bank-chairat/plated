/** Downsamples an image to a small canvas and averages pixel luminance
 * to decide whether white or dark overlay text will read better on top
 * of it — same idea as a photo app's auto contrast-aware caption color.
 *
 * Resolves 'dark' on any failure (CORS-tainted canvas, broken URL,
 * decode error) rather than throwing, since the caller's fallback for
 * 'dark' — white text — is also the safe default for the common case
 * of a normal, not-especially-bright photo. A canvas read failure
 * doesn't mean the image itself is broken (see barcode-scanner.tsx's
 * own camera/canvas usage for a similar don't-fail-the-UI-over-a-canvas-
 * error posture) — it just means brightness couldn't be measured, so
 * this falls back rather than propagating an error the caller would
 * have to handle for what's ultimately a cosmetic decision.
 */
export function getImageBrightness(src: string): Promise<'dark' | 'light'> {
  return new Promise((resolve) => {
    const img = new Image()
    // Required to read pixel data back out of the canvas at all when
    // the image comes from another origin (Supabase storage) — without
    // this the canvas is "tainted" and getImageData throws regardless
    // of the bucket's own CORS headers being permissive.
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      try {
        // Sampling at a small fixed size is enough to estimate overall
        // brightness and much cheaper than reading every pixel of a
        // full-resolution photo.
        const SAMPLE = 24
        const canvas = document.createElement('canvas')
        canvas.width = SAMPLE
        canvas.height = SAMPLE
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve('dark')
          return
        }

        ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE)
        const { data } = ctx.getImageData(0, 0, SAMPLE, SAMPLE)

        let total = 0
        for (let i = 0; i < data.length; i += 4) {
          // Standard perceptual luminance weighting — green reads
          // brighter to the eye than red or blue at the same value.
          total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
        }
        const average = total / (data.length / 4)

        // Tiles overlay text near the bottom-left corner, over a
        // vignette-free flat photo — 150/255 is a bit above the
        // typical midpoint, biasing toward white text (the safer
        // default) unless the image is clearly light.
        resolve(average > 150 ? 'light' : 'dark')
      } catch {
        resolve('dark')
      }
    }

    img.onerror = () => resolve('dark')
    img.src = src
  })
}
