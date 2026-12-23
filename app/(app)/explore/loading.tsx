// Matches explore-category-grid.tsx's actual 2-column tinted-tile
// layout — this previously matched an older 3-column design that's no
// longer what the real grid looks like, so the skeleton didn't line up
// with the content that replaced it.
export default function ExploreLoading() {
  return (
    <div className="grid grid-cols-2 gap-3 p-4 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="aspect-[3/4] rounded-2xl bg-secondary" />
      ))}
    </div>
  )
}
