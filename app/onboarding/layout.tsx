export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-svh max-w-lg mx-auto overflow-hidden">
      <main className="flex-1 min-h-0">{children}</main>
    </div>
  )
}
