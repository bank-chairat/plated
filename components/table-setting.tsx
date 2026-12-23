'use client'

import Image from 'next/image'
import { motion } from 'framer-motion'

const DOTS = 6
const STEP = 0.42 // seconds each dish stays

/**
 * Shown while recipes are being found: an empty plate in the exact spot
 * where the next dish lands, with a few dishes passing through it.
 */
export default function TableSetting({ plateBox, dishes }: { plateBox: React.CSSProperties; dishes: string[] }) {
  const passing = dishes.slice(0, 4)
  return (
    <div role="status" className="absolute inset-0 overflow-hidden bg-background text-left">
      <div className="absolute left-6 top-[max(0.75rem,env(safe-area-inset-top))] flex h-11 items-center gap-1.5" aria-hidden>
        {Array.from({ length: DOTS }, (_, i) => (
          <span key={i} className="relative size-2 rounded-full border border-foreground/50">
            <motion.span
              className="absolute -inset-px rounded-full bg-foreground"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.8, times: [0, 0.08, 0.85, 1], delay: i * 0.2, repeat: Infinity, repeatDelay: 0.4 }}
            />
          </span>
        ))}
      </div>

      <div className="absolute" style={plateBox} aria-hidden>
        <span className="absolute inset-0 rounded-full border border-border" />
        <span className="absolute inset-[13%] overflow-hidden rounded-full border border-border">
          {passing.map((dish, i) => (
            <motion.span
              key={dish}
              className="absolute inset-0"
              initial={{ x: '101%' }}
              animate={{ x: ['101%', '0%', '0%', '-101%'] }}
              transition={{
                duration: STEP * 1.9,
                times: [0, 0.35, 0.55, 1],
                delay: i * STEP,
                repeat: Infinity,
                repeatDelay: Math.max(0, passing.length * STEP - STEP * 1.9),
                ease: 'easeInOut',
              }}
            >
              <Image src={dish} alt="" fill className="object-cover" />
            </motion.span>
          ))}
        </span>
        <motion.svg
          viewBox="0 0 100 100"
          className="absolute inset-0 size-full overflow-visible text-foreground"
          animate={{ rotate: 360 }}
          transition={{ duration: 1.5, ease: 'linear', repeat: Infinity }}
        >
          <circle cx="50" cy="50" r="49.85" fill="none" stroke="currentColor" strokeWidth="0.45" pathLength="100" strokeDasharray="28 72" strokeLinecap="round" />
        </motion.svg>
      </div>

      <p className="absolute inset-x-6 bottom-[calc(12.25rem+env(safe-area-inset-bottom))] font-serif text-[2.5rem] font-light leading-[1.04] tracking-tight text-foreground">
        Setting
        <br />
        the table
      </p>
    </div>
  )
}
