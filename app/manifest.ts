import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Plated',
    short_name: 'Plated',
    description: 'Discover peer-reviewed recipes matched to your ingredients and appliances.',
    start_url: '/discover',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    // Matches the Discover page backdrop so the launch splash doesn't
    // flash white before the deck renders.
    background_color: '#12201a',
    theme_color: '#2f4a3c',
    // Categories help app stores / discovery surfaces classify the app
    categories: ['food', 'lifestyle'],
    icons: [
      { src: '/icon', sizes: '180x180', type: 'image/png' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
    // screenshots: [
    //   {
    //     src: '/screenshot-mobile.png',
    //     sizes: '390x844',
    //     type: 'image/png',
    //     // @ts-expect-error — 'narrow' is valid per spec but not yet in TS types
    //     form_factor: 'narrow',
    //     label: 'Discover recipes on Plated',
    //   },
    // ],
  }
}
