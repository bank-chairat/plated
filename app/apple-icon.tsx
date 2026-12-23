import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Replaces the old static public/apple-icon.png. No border-radius here —
// iOS applies its own rounded-square mask on top of whatever's supplied,
// so pre-rounding it ourselves would double up / look inconsistent with
// every other icon on the home screen.
export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default async function AppleIcon() {
  const fontData = await readFile(join(process.cwd(), 'app/pacifico-icon.ttf'))

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#2f4a3c',
        }}
      >
        <span
          style={{
            fontFamily: 'Pacifico',
            fontSize: 48,
            color: '#f5f1e8',
            lineHeight: 1,
          }}
        >
          Plated
        </span>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: 'Pacifico', data: fontData, style: 'normal', weight: 400 }],
    },
  )
}
