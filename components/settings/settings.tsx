'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import BottomSheet from '@/components/bottom-sheet'
import SettingsAbout from '@/components/settings/settings-about'
import SettingsAccount from '@/components/settings/settings-account'
import SettingsFood, { eatsInWords } from '@/components/settings/settings-food'
import SettingsNotifications, { notifiesInWords } from '@/components/settings/settings-notifications'
import SettingsPlan from '@/components/settings/settings-plan'
import { NextStep, SettingsLink, SettingsPage } from '@/components/settings/settings-parts'
import { FACTS } from '@/components/recipe-parts'
import { getDietaryPreferences, updateDietaryPreferences, type DietaryPreferences } from '@/app/actions/dietary'
import { getNotificationPreferences, updateNotificationPreferences, type NotificationPreferences } from '@/app/actions/notifications'

export type SettingsScreen = 'menu' | 'plan' | 'food' | 'notifications' | 'account' | 'about' | 'logout'

type Props = {
  /** Which page is showing, or null when settings are closed. */
  screen: SettingsScreen | null
  onScreen: (screen: SettingsScreen | null) => void
  isPremium: boolean
  cancelAt?: string | null
  email?: string | null
  onEditProfile: () => void
  onSignOut: () => void
}

/** One page that slides in. The menu says what everything is set to, so you often don't need to open it. */
export default function Settings({ screen, onScreen, isPremium, cancelAt, email, onEditProfile, onSignOut }: Props) {
  const [food, setFood] = useState<DietaryPreferences | null>(null)
  const [notify, setNotify] = useState<NotificationPreferences | null>(null)
  const [error, setError] = useState<string | null>(null)
  const open = screen !== null

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError(null)
    Promise.all([getDietaryPreferences(), getNotificationPreferences()])
      .then(([diet, notifications]) => {
        if (cancelled) return
        setFood(diet)
        setNotify(notifications)
      })
      .catch(() => !cancelled && setError('Could not load your settings.'))
    return () => { cancelled = true }
  }, [open])

  // Shows right away and goes back if it couldn't be saved.
  function save<T>(before: T, next: T, show: (value: T) => void, send: (value: T) => Promise<unknown>) {
    show(next)
    setError(null)
    send(next).catch(() => {
      show(before)
      setError('Could not save that. Please try again.')
    })
  }

  const toMenu = () => { setError(null); onScreen('menu') }

  return (
    <BottomSheet open={open} onClose={() => onScreen(null)} page contentClassName="px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <motion.div key={screen ?? 'closed'} initial={{ opacity: 0, x: screen === 'menu' ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="min-h-full">
        {screen === 'menu' && (
          <SettingsPage title="Settings" onBack={() => onScreen(null)}>
            <SettingsLink title="Your plan" now={isPremium ? 'Plated Black' : 'Free'} onClick={() => onScreen('plan')} />
            <SettingsLink title="What you eat" now={food ? eatsInWords(food) : '\u00a0'} onClick={() => onScreen('food')} />
            <SettingsLink title="Notifications" now={notify ? notifiesInWords(notify) : '\u00a0'} onClick={() => onScreen('notifications')} />
            <SettingsLink title="Account" now={email ?? 'Password and profile'} onClick={() => onScreen('account')} />
            <SettingsLink title="Help and about" now="Support, privacy and terms" onClick={() => onScreen('about')} />
            <button type="button" onClick={() => onScreen('logout')} className="mt-5 h-12 text-left text-[15px] font-light text-muted-foreground">Log out</button>
          </SettingsPage>
        )}
        {screen === 'plan' && <SettingsPlan isPremium={isPremium} cancelAt={cancelAt} onBack={toMenu} />}
        {screen === 'food' && <SettingsFood prefs={food} error={error} onBack={toMenu} onChange={(next) => food && save(food, next, setFood, updateDietaryPreferences)} />}
        {screen === 'notifications' && <SettingsNotifications prefs={notify} error={error} onBack={toMenu} onChange={(next) => notify && save(notify, next, setNotify, updateNotificationPreferences)} />}
        {screen === 'account' && <SettingsAccount email={email} onEditProfile={onEditProfile} onBack={toMenu} />}
        {screen === 'about' && <SettingsAbout onBack={toMenu} />}
        {screen === 'logout' && (
          <SettingsPage title="Log out?" onBack={toMenu}>
            <p className={FACTS}>Your recipes and saves will be here when you come back.</p>
            <NextStep onClick={onSignOut}>Log out</NextStep>
          </SettingsPage>
        )}
      </motion.div>
    </BottomSheet>
  )
}
