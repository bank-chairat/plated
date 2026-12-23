'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import WheelPicker from '@/components/wheel-picker'
import {
  CUISINE_TAG_OPTIONS,
  DIETARY_TAG_OPTIONS,
  DIFFICULTIES,
  MEAL_TYPE_TAG_OPTIONS,
  SERVINGS_OPTIONS,
  SPICE_LEVELS,
  TAG_OPTIONS,
  TIME_OPTIONS,
} from '@/components/recipe-form/constants'
import { APPLIANCE_CATALOG } from '@/lib/appliance-catalog'

type Props = {
  timeMinutes: number
  servings: number
  difficulty: string
  spiceLevel: string
  appliances: string[]
  tags: string[]
  onTimeChange: (value: number) => void
  onServingsChange: (value: number) => void
  onDifficultyChange: (value: string) => void
  onSpiceLevelChange: (value: string) => void
  onToggleAppliance: (value: string) => void
  onToggleTag: (tag: string) => void
}

type Option = { value: string; label: string }
type Word = { text: string; chosen: boolean; choices: React.ReactNode }

const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0])
const plain = (values: string[]): Option[] => values.map((value) => ({ value, label: value }))
const tagged = (options: { tag: string; label: string }[]): Option[] => options.map(({ tag, label }) => ({ value: tag, label }))

/** Everything about the dish as one sentence, the same way the filters read. Tap a word to change it. */
export default function RecipeSentence(props: Props) {
  const { timeMinutes, servings, difficulty, spiceLevel, appliances, tags } = props
  const [active, setActive] = useState<string | null>(null)

  // On short phones the choices open below the edge, so bring them up.
  const below = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!active) return
    const timeout = window.setTimeout(() => below.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 260)
    return () => window.clearTimeout(timeout)
  }, [active])

  const some = (options: { tag: string; label: string }[], empty: string, lower = true): Word => {
    const names = options.filter(({ tag }) => tags.includes(tag)).map(({ label }) => (lower ? label.toLowerCase() : label))
    return {
      text: list(names) ?? empty,
      chosen: names.length > 0,
      choices: <Choices options={tagged(options)} selected={tags} onPick={props.onToggleTag} />,
    }
  }

  const words: Record<string, Word> = {
    time: { text: `${timeMinutes} minutes`, chosen: true, choices: <WheelPicker options={TIME_OPTIONS} value={timeMinutes} onChange={props.onTimeChange} /> },
    servings: { text: String(servings), chosen: true, choices: <WheelPicker options={SERVINGS_OPTIONS} value={servings} onChange={props.onServingsChange} /> },
    difficulty: { text: difficulty.toLowerCase(), chosen: true, choices: <Choices options={plain(DIFFICULTIES)} selected={[difficulty]} onPick={(value) => { props.onDifficultyChange(value); setActive(null) }} /> },
    spice: { text: spiceLevel === 'Medium' ? 'a bit spicy' : spiceLevel === 'Hot' ? 'spicy' : 'mild', chosen: true, choices: <Choices options={SPICE_LEVELS.map((value) => ({ value, label: value === 'Medium' ? 'A bit spicy' : value === 'Hot' ? 'Spicy' : value }))} selected={[spiceLevel]} onPick={(value) => { props.onSpiceLevelChange(value); setActive(null) }} /> },
    tools: { text: list(appliances.map((name) => name.toLowerCase())) ?? 'some tools', chosen: appliances.length > 0, choices: <Choices options={plain(APPLIANCE_CATALOG)} selected={appliances} onPick={props.onToggleAppliance} /> },
    cuisine: some(CUISINE_TAG_OPTIONS, 'a cuisine', false),
    meal: some(MEAL_TYPE_TAG_OPTIONS, 'a meal'),
    mood: some(TAG_OPTIONS, 'an occasion'),
    diet: some(DIETARY_TAG_OPTIONS, 'a diet'),
  }

  const word = (key: string) => {
    const { text, chosen } = words[key]
    const on = active === key
    const look = on
      ? 'text-foreground decoration-foreground'
      : active
        ? 'text-foreground/30 decoration-foreground/15'
        : chosen
          ? 'text-foreground decoration-foreground'
          : 'text-muted-foreground decoration-foreground/30'
    const toggle = () => setActive(on ? null : key)
    // A span, not a button, so long choices wrap like the rest of the sentence.
    return (
      <span
        role="button"
        tabIndex={0}
        aria-expanded={on}
        aria-label={`${key}: ${text}`}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          toggle()
        }}
        className={`cursor-pointer py-1 underline decoration-1 underline-offset-[6px] outline-none transition-colors duration-300 [text-decoration-skip-ink:none] ${look}`}
      >
        {text.split(' ').map((part, i) => <Fragment key={i}>{i > 0 && ' '}<span className="whitespace-nowrap">{part}</span></Fragment>)}
      </span>
    )
  }

  return (
    <div>
      <p className={`font-serif text-[1.6rem] font-light leading-[1.62] tracking-tight transition-colors duration-300 ${active ? 'text-foreground/30' : 'text-foreground'}`}>
        Takes {word('time')}, feeds {word('servings')}. It’s {word('difficulty')} and {word('spice')}, made with {word('tools')}. {words.cuisine.chosen ? <>{word('cuisine')},</> : <>From {word('cuisine')},</>} for {word('meal')} and {word('mood')}. Fits {word('diet')}.
      </p>
      <AnimatePresence initial={false} mode="wait">
        {active && (
          <motion.div key={active} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }} className="overflow-hidden">
            <div ref={below} className="scroll-mb-24 pt-3">
              {words[active].choices}
              <div className="flex justify-end">
                <button type="button" onClick={() => setActive(null)} className="h-11 text-[15px] text-foreground">Done</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Choices({ options, selected, onPick }: { options: Option[]; selected: string[]; onPick: (value: string) => void }) {
  return (
    <div className="flex flex-wrap gap-x-5">
      {options.map(({ value, label }) => {
        const on = selected.includes(value)
        return (
          <button key={value} type="button" aria-pressed={on} onClick={() => onPick(value)} className="min-h-11 text-left text-base font-light">
            <span className={`underline decoration-1 underline-offset-[6px] transition-colors [text-decoration-skip-ink:none] ${on ? 'text-foreground decoration-foreground' : 'text-muted-foreground decoration-transparent'}`}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
