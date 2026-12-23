import { ArrowRight } from 'lucide-react'

// Where the plate sits. Smaller on short screens so the words below always fit.
const PLATE = 'min(90cqw, calc(100dvh - 25.5rem))'
export const PLATE_BOX = { left: '-1cqw', top: `calc(7rem + max(0px, (100dvh - 26.5rem - ${PLATE}) / 2))`, width: PLATE, aspectRatio: '1' } as const

/** The end of the deck: an empty plate where the last dish was, and one big line. */
export default function EmptyPlate({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="absolute inset-0">
      <div className="absolute" style={PLATE_BOX} aria-hidden>
        <span className="absolute inset-0 rounded-full border border-foreground/20" />
        <span className="absolute inset-[13%] rounded-full border border-border" />
      </div>
      <div className="absolute inset-x-6 bottom-[calc(6.25rem+env(safe-area-inset-bottom))]">
        <h2 className="-ml-[0.04em] whitespace-nowrap font-serif text-[17cqw] font-light leading-[1.1] tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 text-[15px] font-light text-muted-foreground">{description}</p>
        <div className="mt-2 flex h-11 justify-end">
          {action && (
            <button type="button" onClick={action.onClick} className="flex h-11 items-center gap-1.5 text-[15px] text-foreground">
              {action.label}
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
