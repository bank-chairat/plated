'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Signup no longer collects a name (moved here to reduce signup friction —
// name isn't needed to create the account, only to display one). This is
// the first thing the onboarding flow asks for.
export async function updateProfileName(name: string): Promise<void> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const trimmed = name.trim()
  if (!trimmed) return

  const { error } = await supabase
    .from('profiles')
    .update({ name: trimmed })
    .eq('id', user.id)

  if (error) {
    console.error('Failed to update profile name:', error)
    throw new Error('Could not save your name — please try again.')
  }
}
