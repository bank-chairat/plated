import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Fraunces } from 'next/font/google'
import './globals.css'
import { ServiceWorkerRegister } from '@/components/service-worker-register'
import IosViewportFix from '@/components/ios-viewport-fix'


const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  style: ['normal', 'italic'],
})

export const metadata: Metadata = {
  title: 'Plated',
  description: 'Discover peer-reviewed recipes matched to your ingredients and appliances.',
  generator: 'v0.app',
  // Tells iOS Safari this is a full-screen web app; hides the browser chrome
  // when launched from the Home Screen via "Add to Home Screen".
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Plated',
    // Startup images tell iOS what to show during the splash screen while
    // the JS bundle boots. One entry per common iPhone screen size.
    startupImage: [
      // iPhone 16 Pro Max
      {
        url: '/apple-icon',
        media:
          '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)',
      },
      // iPhone 15 / 14 Pro
      {
        url: '/apple-icon',
        media:
          '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)',
      },
      // iPhone SE / 13 mini
      {
        url: '/apple-icon',
        media:
          '(device-width: 375px) and (device-height: 667px) and (-webkit-device-pixel-ratio: 2)',
      },
    ],
  },
  // Prevents a phone number detection banner from appearing over UI
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Let the page paint edge-to-edge behind the notch and home indicator;
  // individual elements offset themselves with env(safe-area-inset-*).
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="bg-background">
      <body className={`${inter.variable} ${fraunces.variable} font-sans antialiased`}>
        <IosViewportFix />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
