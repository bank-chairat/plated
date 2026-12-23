import BottomNav from '@/components/bottom-nav'
import { AppToastProvider } from '@/components/app-toast'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Auth and onboarding redirect are both handled in middleware (proxy.ts).
  return (
    <AppToastProvider>
      <div className="flex flex-col h-dvh max-w-lg mx-auto overflow-hidden">
        <main className="flex-1 overflow-y-auto pb-16 pt-[env(safe-area-inset-top)]">{children}</main>
        <BottomNav />
      </div>
    </AppToastProvider>
  )
}
