// Three-dot "thinking" indicator for the picker sheets — replaces the
// plain "Searching…" / "Loading…" strings. Staggered delays on the same
// bounce animation is what makes them ripple instead of hop in unison.

type Props = {
  className?: string
}

export default function BobbingDots({ className }: Props) {
  return (
    <span
      className={`flex items-center gap-1 ${className ?? ''}`}
      role="status"
      aria-label="Loading"
    >
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="size-1.5 animate-bounce rounded-full bg-muted-foreground"
          style={{
            animationDelay: `${index * 150}ms`,
          }}
        />
      ))}
    </span>
  )
}
