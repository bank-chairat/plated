import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Replaces the old static public/icon.svg — same "Plated" wordmark treatment
// already used on the profile page header (see profile-view.tsx's Pacifico
// import), just rendered as the app icon instead of in-app text.
export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default async function Icon() {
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
          borderRadius: 37,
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
