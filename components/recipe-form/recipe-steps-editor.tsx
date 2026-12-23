import { SECTION_TITLE } from '@/components/recipe-parts'
import type { StepRow } from '@/components/recipe-form/types'

const ASK = ['What comes first?', 'And then?']

type Props = {
  steps: StepRow[]
  onStepChange: (id: string, value: string) => void
  onStepBlur: (id: string) => void
  getTextareaRef: (id: string) => (element: HTMLTextAreaElement | null) => void
  onAutoResize: (element: HTMLTextAreaElement | null) => void
}

/** Numbered like the finished steps. There is always an empty one waiting at the end. */
export default function RecipeStepsEditor({ steps, onStepChange, onStepBlur, getTextareaRef, onAutoResize }: Props) {
  return (
    <section>
      <h2 className={`mb-1 flex min-h-11 items-center ${SECTION_TITLE}`}>Steps</h2>
      <ol>
        {steps.map((step, i) => (
          <li key={step.id} className="flex gap-4 py-2.5">
            <span className={`w-5 shrink-0 font-serif text-[1.65rem] font-light leading-none ${step.text ? 'text-muted-foreground' : 'text-muted-foreground/50'}`}>{i + 1}</span>
            <textarea
              ref={getTextareaRef(step.id)}
              value={step.text}
              rows={1}
              aria-label={`Step ${i + 1}`}
              placeholder={ASK[Math.min(i, 1)]}
              onChange={(event) => {
                onStepChange(step.id, event.target.value.replace(/\n/g, ' '))
                onAutoResize(event.target)
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault()
                event.currentTarget.closest('li')?.nextElementSibling?.querySelector('textarea')?.focus()
              }}
              onBlur={() => onStepBlur(step.id)}
              className="block flex-1 resize-none overflow-hidden bg-transparent text-[15px] leading-relaxed text-foreground outline-none placeholder:font-light placeholder:text-muted-foreground"
            />
          </li>
        ))}
      </ol>
    </section>
  )
}
