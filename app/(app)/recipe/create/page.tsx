import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CreateRecipeForm from '@/components/create-recipe-form'

export default async function CreateRecipePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, image, level')
    .eq('id', user.id)
    .single()

  return (
    <CreateRecipeForm
      userId={user.id}
      authorName={profile?.name ?? 'You'}
      authorImage={profile?.image ?? null}
      authorLevel={profile?.level ?? ''}
    />
  )
}
