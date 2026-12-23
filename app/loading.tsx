// Shown while app/(app)/layout.tsx itself resolves (auth + onboarding
// check) — this runs *before* any nested route's own loading.tsx (like
// discover/loading.tsx), so without this boundary here, navigating into
// the (app) group from somewhere outside it (e.g. /onboarding) has a
// blank gap with nothing rendered yet.
//
// This uses the same card-shaped skeleton as discover/loading.tsx rather
// than a generic spinner: in practice this outer boundary is the one that
// actually covers the visible gap (Discover's own data is usually ready
// by the time this resolves, so discover/loading.tsx rarely gets its own
// separate moment on screen) — so this needs to look like the real
// destination, not a plain loading indicator.
export default function AppGroupLoading() {
  return (
    <div className="fixed inset-0 z-0 bg-[#12201a] flex justify-center">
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
