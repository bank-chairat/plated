// Three-dot "thinking" indicator — replaces plain spinners in places
// where a spinner feels too heavy/mechanical for a quick action (search
// loading, unlocking a recipe, etc). Staggered delays on the same bounce
// animation is what makes them ripple instead of hop in unison.
//
// Uses bg-current so it inherits whatever text/icon color it's placed
// in (gold on the unlock button, muted-foreground in a search sheet,
// etc.) rather than a fixed color that might clash with its context.

export default function BobbingDots({ className }: { className?: string }) {
  return (
    <span className={`flex items-center gap-1 ${className ?? ''}`} role="status" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 rounded-full bg-current animate-bounce"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  )
}
