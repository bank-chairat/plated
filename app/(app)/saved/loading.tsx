// Same shapes as the page: words along the top, one big plate, then rows.
export default function SavedLoading() {
  return (
    <div className="flex min-h-full animate-pulse flex-col overflow-hidden px-6 pt-5 [container-type:inline-size]">
      <div className="flex gap-6">
        {[36, 96, 88].map((width) => (
          <span key={width} className="h-6 rounded-full bg-secondary" style={{ width }} />
        ))}
      </div>
      <span className="-ml-[22.5cqw] mt-20 size-[63cqw] shrink-0 rounded-full bg-secondary" />
      {[0, 1, 2].map((i) => (
        <span key={i} className="mt-6 flex items-center gap-5">
          <span className="size-20 shrink-0 rounded-full bg-secondary" />
          <span className="h-5 w-1/2 rounded-full bg-secondary" />
        </span>
      ))}
    </div>
  )
}
