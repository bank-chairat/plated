'use client'

import { useState } from 'react'
import { FACTS } from '@/components/recipe-parts'

type Props = {
  steps: string[]
  /** Small note on the right of the title, such as the appliances needed. */
  note?: string
}

export default function RecipeInstructionsList({ steps, note }: Props) {
  // Purely a session checklist for cooking along — not persisted, since
  // there's no server concept of "step completion" for a recipe today.
  const [done, setDone] = useState<boolean[]>(() => steps.map(() => false))

  if (steps.length === 0) return null

  function toggle(idx: number) {
    setDone((d) => d.map((v, i) => (i === idx ? !v : v)))
  }

  return (
    <section>
      <div className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="font-serif text-2xl font-light tracking-tight text-foreground">Steps</h2>
        {note && <span className={`text-right ${FACTS}`}>{note}</span>}
      </div>

      <ol>
        {steps.map((step, idx) => (
          <li key={idx}>
            <button
              type="button"
              aria-pressed={done[idx]}
              onClick={() => toggle(idx)}
              className={`flex w-full gap-4 py-2.5 text-left transition-opacity duration-300 ${done[idx] ? 'opacity-40' : ''}`}
            >
              <span className="w-5 shrink-0 font-serif text-[1.65rem] font-light leading-none text-muted-foreground">
                {idx + 1}
              </span>
              <span className={`flex-1 text-[15px] leading-relaxed text-foreground ${done[idx] ? 'line-through decoration-1' : ''}`}>{step}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
