'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Pacifico } from 'next/font/google'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft } from 'lucide-react'
import { updateProfileName } from '@/app/actions/profile'
import {
  updateDietaryPreferences,
  completeOnboarding,
  type DietaryPreferences,
} from '@/app/actions/dietary'

const pacifico = Pacifico({
  subsets: ['latin'],
  weight: '400',
})

type StepKey = keyof DietaryPreferences

const STEPS: { key: StepKey; question: string }[] = [
  { key: 'vegetarian', question: 'Are you vegetarian?' },
  { key: 'vegan', question: 'Are you vegan?' },
  { key: 'glutenFree', question: 'Do you avoid gluten?' },
  { key: 'dairyFree', question: 'Do you avoid dairy?' },
  { key: 'nutFree', question: 'Do you avoid nuts?' },
]

const DEFAULT_PREFERENCES: DietaryPreferences = {
  vegetarian: false,
  vegan: false,
  glutenFree: false,
  dairyFree: false,
  nutFree: false,
  // Not asked during onboarding (keeping that flow to the original 5) —
  // these stay Settings-only for now, defaulted here just to satisfy the
  // shared DietaryPreferences type.
  shellfishFree: false,
  soyFree: false,
  eggFree: false,
  peanutFree: false,
}

// Step 0 is the name question; steps 1..STEPS.length are the dietary
// questions (STEPS[stepIndex - 1]); TOTAL_STEPS is the "all set" screen.
const TOTAL_STEPS = 1 + STEPS.length
const DONE_STEP = TOTAL_STEPS

export default function OnboardingPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [preferences, setPreferences] = useState<DietaryPreferences>(DEFAULT_PREFERENCES)
  const [stepIndex, setStepIndex] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  const isNameStep = stepIndex === 0
  const currentDietaryStep =
    stepIndex >= 1 && stepIndex <= STEPS.length ? STEPS[stepIndex - 1] : null

  async function finish(finalName: string, finalPreferences: DietaryPreferences) {
    setDirection(1)
    setStepIndex(DONE_STEP)
    setSaveState('saving')
    try {
      const trimmedName = finalName.trim()
      if (trimmedName) {
        await updateProfileName(trimmedName)
      }
      const hasAnyPreference = Object.values(finalPreferences).some(Boolean)
      if (hasAnyPreference) {
        await updateDietaryPreferences(finalPreferences)
      }
      await completeOnboarding()
      setSaveState('saved')
    } catch {
      setSaveState('error')
    }
  }

  function handleNameContinue(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setDirection(1)
    setStepIndex(1)
  }

  function handleAnswer(value: boolean) {
    if (!currentDietaryStep) return
    const next = { ...preferences, [currentDietaryStep.key]: value }
    setPreferences(next)

    if (stepIndex === STEPS.length) {
      finish(name, next)
    } else {
      setDirection(1)
      setStepIndex((i) => i + 1)
    }
  }

  function handleBack() {
    if (stepIndex === 0) return
    setDirection(-1)
    setStepIndex((i) => i - 1)
  }

  function handleSkipAll() {
    finish(name, preferences)
  }

  return (
    <div className="flex flex-col h-full px-4 pb-8 pt-6 overflow-hidden">
      {/* Header: back + progress + skip. Hidden once we reach the done screen. */}
      {stepIndex < DONE_STEP && (
        <div className="flex items-center gap-3 mb-10">
          <button
            type="button"
            onClick={handleBack}
            disabled={stepIndex === 0}
            aria-label="Back"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-foreground transition-colors hover:bg-secondary disabled:opacity-0"
          >
            <ChevronLeft size={22} />
          </button>

          <div className="flex flex-1 gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <div
                key={i}
                className="h-1.5 flex-1 rounded-full bg-secondary overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                  style={{ width: i < stepIndex ? '100%' : i === stepIndex ? '50%' : '0%' }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSkipAll}
            className="shrink-0 text-sm font-medium text-muted-foreground"
          >
            Skip
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait" custom={direction}>
          {isNameStep ? (
            <motion.div
              key="name"
              custom={direction}
              variants={{
                enter: (dir: 1 | -1) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (dir: 1 | -1) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex flex-col items-center text-center gap-6 w-full"
            >
              <h1 className="text-2xl font-bold text-foreground">
                What should we call you?
              </h1>

              <form onSubmit={handleNameContinue} className="flex flex-col gap-3 w-full max-w-xs mt-2">
                <input
                  type="text"
                  autoComplete="name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="h-14 w-full rounded-full border border-border bg-transparent px-5 text-center text-base text-foreground placeholder:text-muted-foreground/50 outline-none focus-visible:ring-2 focus-visible:ring-foreground/20"
                />
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="flex h-14 w-full items-center justify-center rounded-full bg-foreground text-base font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  Continue
                </button>
              </form>
            </motion.div>
          ) : currentDietaryStep ? (
            <motion.div
              key={currentDietaryStep.key}
              custom={direction}
              variants={{
                enter: (dir: 1 | -1) => ({ x: dir > 0 ? 60 : -60, opacity: 0 }),
                center: { x: 0, opacity: 1 },
                exit: (dir: 1 | -1) => ({ x: dir > 0 ? -60 : 60, opacity: 0 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex flex-col items-center text-center gap-6 w-full"
            >
              <h1 className="text-2xl font-bold text-foreground">
                {currentDietaryStep.question}
              </h1>

              <div className="flex gap-3 w-full max-w-xs mt-2">
                <button
                  type="button"
                  onClick={() => handleAnswer(false)}
                  className="flex h-14 flex-1 items-center justify-center rounded-full border border-border text-base font-medium text-foreground transition-colors hover:bg-secondary/50"
                >
                  No
                </button>
                <button
                  type="button"
                  onClick={() => handleAnswer(true)}
                  className="flex h-14 flex-1 items-center justify-center rounded-full bg-foreground text-base font-medium text-background transition-opacity hover:opacity-90"
                >
                  Yes
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="flex flex-col items-center text-center gap-6 w-full"
            >
              <div>
                <span className={`${pacifico.className} text-3xl leading-none text-primary block mb-3`}>
                  Plated
                </span>
                <h1 className="text-xl font-bold text-foreground">
                  {name.trim() ? `You're all set, ${name.trim().split(' ')[0]}` : "You're all set"}
                </h1>
                <p className="text-sm text-muted-foreground mt-1 max-w-[28ch]">
                  {saveState === 'error'
                    ? 'We had trouble saving that, but you can still continue — try again anytime from Settings.'
                    : "We'll use this to highlight recipes that fit. You can change it anytime in Settings."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => router.replace('/discover')}
                disabled={saveState === 'saving'}
                className="flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50"
              >
                {saveState === 'saving' ? 'Saving...' : 'Start exploring'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
