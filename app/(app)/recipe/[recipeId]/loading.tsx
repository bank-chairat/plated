// Shown instantly on navigation while the actual recipe page's data is
// still being fetched on the server — see the note in the profile
// route's loading.tsx for why this matters for perceived (and actual
// prefetch) speed, not just for the "loading" route itself.
export default function RecipeLoading() {
  return (
    <div className="flex flex-col min-h-full animate-pulse">
      <div className="aspect-[4/3] bg-secondary shrink-0" />
      <div className="flex-1 px-4 pt-5 pb-8 flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <div className="h-7 w-3/4 rounded bg-secondary" />
          <div className="h-4 w-40 rounded bg-secondary" />
          <div className="flex gap-2 mt-1">
            <div className="h-7 w-20 rounded-full bg-secondary" />
            <div className="h-7 w-20 rounded-full bg-secondary" />
            <div className="h-7 w-24 rounded-full bg-secondary" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5">
          <div className="h-5 w-28 rounded bg-secondary" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 rounded-lg bg-secondary" />
          ))}
        </div>
      </div>
    </div>
  )
}
