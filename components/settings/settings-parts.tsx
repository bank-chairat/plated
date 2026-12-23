import { ArrowRight } from 'lucide-react'
import { BackButton, FACTS } from '@/components/recipe-parts'

/** Every settings page: back arrow, one big title, then its content. */
export function SettingsPage({ title, onBack, children }: { title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="-ml-3 pt-[max(0.75rem,env(safe-area-inset-top))]"><BackButton onClick={onBack} /></div>
      <h1 className="mb-7 mt-3 font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-foreground">{title}</h1>
      {children}
    </div>
  )
}

/** A big word that leads somewhere, with what it's set to now underneath. */
export function SettingsLink({ title, now, onClick }: { title: string; now?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="block w-full py-3 text-left">
      <span className="block font-serif text-[1.75rem] font-light leading-tight tracking-tight text-foreground">{title}</span>
      {now && <span className={`mt-0.5 block truncate ${FACTS}`}>{now}</span>}
    </button>
  )
}

/** The one thing to do on a page: words and an arrow, on the thumb's side. */
export function NextStep({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <div className="mt-4 flex justify-end">
      <button type="button" {...rest} className="flex h-12 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-40">
        {children}
        <ArrowRight size={16} strokeWidth={1.5} />
      </button>
    </div>
  )
}

export function Problem({ children }: { children: React.ReactNode }) {
  return children ? <p role="alert" className="mt-4 text-[15px] font-light text-destructive">{children}</p> : null
}
