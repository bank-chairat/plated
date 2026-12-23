'use client'

import { Problem, SettingsPage } from '@/components/settings/settings-parts'
import { FACTS } from '@/components/recipe-parts'
import type { NotificationPreferences } from '@/app/actions/notifications'

const KINDS: { key: keyof NotificationPreferences; title: string; short: string; when: string }[] = [
  { key: 'comments', title: 'Tips', short: 'tips', when: 'Someone leaves a tip on your recipe' },
  { key: 'recipeUpdates', title: 'Saved recipes', short: 'saved recipes', when: 'A recipe you saved changes' },
  { key: 'productUpdates', title: 'Plated news', short: 'news', when: 'Something new in the app' },
]

/** "Tips and saved recipes" */
export function notifiesInWords(prefs: NotificationPreferences) {
  const on = KINDS.filter(({ key }) => prefs[key]).map(({ short }) => short)
  if (on.length === 0) return 'All off'
  const text = on.length > 1 ? `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}` : on[0]
  return text[0].toUpperCase() + text.slice(1)
}

export default function SettingsNotifications({ prefs, error, onChange, onBack }: { prefs: NotificationPreferences | null; error: string | null; onChange: (next: NotificationPreferences) => void; onBack: () => void }) {
  return (
    <SettingsPage title="Notifications" onBack={onBack}>
      {prefs && KINDS.map(({ key, title, when }) => {
        const on = prefs[key]
        return (
          <button key={key} type="button" role="switch" aria-checked={on} aria-label={title} onClick={() => onChange({ ...prefs, [key]: !on })} className="flex w-full items-baseline justify-between gap-4 py-3 text-left">
            <span className="min-w-0">
              <span className={`block font-serif text-[1.75rem] font-light leading-tight tracking-tight transition-colors ${on ? 'text-foreground' : 'text-muted-foreground/60'}`}>{title}</span>
              <span className={`mt-0.5 block ${FACTS}`}>{when}</span>
            </span>
            <span className={`w-7 shrink-0 text-right text-[15px] font-light ${on ? 'text-foreground' : 'text-muted-foreground/60'}`}>{on ? 'on' : 'off'}</span>
          </button>
        )
      })}
      {/* TODO: push and email aren't sent yet, these choices are only saved. */}
      {prefs && <p className={`mt-6 ${FACTS}`}>For now these only show inside Plated.</p>}
      <Problem>{error}</Problem>
    </SettingsPage>
  )
}
