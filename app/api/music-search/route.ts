import { NextRequest, NextResponse } from 'next/server'

// Apple's iTunes Search API — free, no key/OAuth needed, and (unlike
// Spotify's Web API, which stopped reliably returning preview_url for
// most apps as of a November 2024 change) still returns a real 30-second
// preview clip for most tracks. Proxied server-side rather than called
// directly from the client so requests are easy to rate-limit/cache
// later, and so this route is the one place that'd need to change if the
// search source ever does.
//
// Apple's terms: preview clips may be used to promote store content, not
// as general-purpose playback — the picker UI links back to the track's
// storeUrl for exactly that reason.

export async function GET(request: NextRequest) {
  const term = request.nextUrl.searchParams.get('term')?.trim()
  if (!term) {
    return NextResponse.json({ results: [] })
  }

  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=10&term=${encodeURIComponent(term)}`

  try {
    const res = await fetch(url)
    if (!res.ok) {
      return NextResponse.json({ results: [] }, { status: 502 })
    }
    const data = await res.json()

    const results = (data.results ?? [])
      // Only tracks with a real preview clip are useful here — a result
      // with no previewUrl can't do the one thing this feature is for.
      .filter((track: any) => track.previewUrl)
      .map((track: any) => ({
        id: String(track.trackId),
        title: track.trackName as string,
        artist: track.artistName as string,
        artworkUrl: (track.artworkUrl100 as string)?.replace('100x100', '300x300'),
        previewUrl: track.previewUrl as string,
        storeUrl: track.trackViewUrl as string,
      }))

    return NextResponse.json({ results })
  } catch (error) {
    console.error('Music search failed:', error)
    return NextResponse.json({ results: [] }, { status: 502 })
  }
}
