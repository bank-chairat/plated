// Matches RecipeSwipeDeck's card shape (h-dvh, rounded-3xl, bottom-anchored
// text over the image) so this reads as "the same screen, just loading"
// rather than a different layout flashing in before the real one.
export default function DiscoverLoading() {
  return (
    <div className="fixed inset-0 z-0 bg-background flex justify-center">
      <div className="w-full max-w-lg h-full relative">
        <div className="absolute inset-x-0 top-0 h-dvh rounded-3xl overflow-hidden bg-secondary animate-pulse">
          <div className="absolute inset-x-0 bottom-0 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] flex flex-col gap-3">
            <div className="h-6 w-2/3 rounded-full bg-muted-foreground/30" />
            <div className="h-4 w-1/3 rounded-full bg-muted-foreground/30" />
            <div className="flex gap-2 mt-1">
              <div className="h-8 w-24 rounded-full bg-muted-foreground/30" />
              <div className="h-8 w-8 rounded-full bg-muted-foreground/30" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
