type Tab = 'grocery' | 'pantry'

const WORDS: { key: Tab; label: string }[] = [
  { key: 'grocery', label: 'To buy' },
  { key: 'pantry', label: 'At home' },
]

export default function GroceriesTabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <div className="sticky top-0 z-20 flex gap-6 bg-background px-6 pt-2 before:absolute before:inset-x-0 before:bottom-full before:h-[env(safe-area-inset-top)] before:bg-background before:content-['']">
      {WORDS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={tab === key}
          onClick={(event) => {
            event.currentTarget.closest('main')?.scrollTo(0, 0)
            onChange(key)
          }}
          className={`h-11 border-b font-serif text-xl font-light outline-none transition-colors ${tab === key ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
