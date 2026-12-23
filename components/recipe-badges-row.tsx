'use client'

import { useState } from 'react'
import { Clock, Flame, ChefHat, Check, ChevronDown, ChevronUp } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

type Props = {
  timeMinutes: number
  difficulty: string
  appliances: string[]
}

// Time and difficulty stay static — they're single scalar values with
// nothing further to reveal. Appliances is the only badge that expands,
// since it's the only one backed by real list data worth drilling into.
export default function RecipeBadgesRow({ timeMinutes, difficulty, appliances }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
        <Clock size={13} />
        {timeMinutes} min
      </span>
      <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
        <Flame size={13} />
        {difficulty}
      </span>
      {appliances.length > 0 && (
        <div className="relative">
          <button
            onClick={() => setOpen((o) => !o)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${open ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
              }`}
            aria-expanded={open}
          >
            <ChefHat size={13} />
            {appliances.length} appliance{appliances.length === 1 ? '' : 's'}
            {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          <AnimatePresence>
            {open && (
              <>
                {/* Click-outside catcher */}
                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 top-[calc(100%+6px)] z-20 min-w-[140px] rounded-xl border border-border bg-card p-1.5 shadow-lg"
                >
                  {appliances.map((a) => (
                    <div key={a} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground">
                      <Check size={13} className="text-primary shrink-0" />
                      {a}
                    </div>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
