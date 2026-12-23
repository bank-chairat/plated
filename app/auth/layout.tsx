export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col h-svh max-w-lg mx-auto overflow-y-auto">
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  )
}
