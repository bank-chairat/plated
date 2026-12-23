'use client'

import { useState } from 'react'
import { SettingsLink, SettingsPage } from '@/components/settings/settings-parts'
import { PrivacyText, TermsText } from '@/components/settings/legal-text'
import { FACTS } from '@/components/recipe-parts'

export default function SettingsAbout({ onBack }: { onBack: () => void }) {
  const [view, setView] = useState<'main' | 'privacy' | 'terms'>('main')
  const toMain = () => setView('main')

  if (view === 'privacy') return <SettingsPage title="Privacy" onBack={toMain}><PrivacyText /></SettingsPage>
  if (view === 'terms') return <SettingsPage title="Terms" onBack={toMain}><TermsText /></SettingsPage>

  const mail = 'block py-3 font-serif text-[1.75rem] font-light leading-tight tracking-tight text-foreground'
  return (
    <SettingsPage title="Help and about" onBack={onBack}>
      <a href="mailto:support@example.com?subject=Plated%20Support" className={mail}>Get help<span className={`mt-0.5 block font-sans tracking-normal ${FACTS}`}>support@example.com</span></a>
      <a href="mailto:feedback@example.com?subject=Plated%20Feedback" className={mail}>Share an idea<span className={`mt-0.5 block font-sans tracking-normal ${FACTS}`}>feedback@example.com</span></a>
      <SettingsLink title="Privacy" onClick={() => setView('privacy')} />
      <SettingsLink title="Terms" onClick={() => setView('terms')} />
      <p className={`mt-6 ${FACTS}`}>Plated 1.0.0</p>
    </SettingsPage>
  )
}
