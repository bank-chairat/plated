/** One thing on a list: its name, how much, and a line through it once bought. */
export default function GroceryLine({
  name,
  beside,
  amount,
  bought = false,
  large = false,
  label,
  onPress,
}: {
  name: string
  /** Small, right after the name. */
  beside?: string
  amount: string
  bought?: boolean
  large?: boolean
  label: string
  onPress: () => void
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      className={`flex w-full items-baseline justify-between gap-3 text-left font-light transition-colors ${large ? 'py-2.5' : 'py-2'} ${bought ? 'text-muted-foreground/60' : 'text-foreground'}`}
    >
      <span className={`min-w-0 decoration-1 ${large ? 'font-serif text-2xl leading-tight tracking-tight' : 'text-base leading-snug'} ${bought ? 'line-through' : ''}`}>
        {name}
        {beside && <span className="ml-2.5 whitespace-nowrap font-sans text-sm tracking-normal text-muted-foreground">{beside}</span>}
      </span>
      <span className={`shrink-0 text-sm ${bought ? '' : 'text-muted-foreground'}`}>{amount}</span>
    </button>
  )
}
