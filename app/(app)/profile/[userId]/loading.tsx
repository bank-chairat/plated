// Shown right away while the profile loads, in the same shape as the real page.
export default function ProfileLoading() {
  return (
    <div className="relative -mt-[env(safe-area-inset-top)] min-h-full animate-pulse overflow-x-clip px-6 [container-type:inline-size]">
      <div className="absolute right-[-11.7cqw] top-[calc(env(safe-area-inset-top)*0.35-11.7cqw)] size-[56.5cqw] max-h-80 max-w-80 rounded-full bg-secondary" />
      <div className="pt-[calc(max(0.75rem,env(safe-area-inset-top))+3.5rem)]">
        <div className="h-10 w-32 rounded-full bg-secondary" />
        <div className="mt-3 h-4 w-40 rounded-full bg-secondary" />
      </div>
    </div>
  )
}
