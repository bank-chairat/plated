import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import ProfileEditForm from '@/components/profile-edit-form'

type Props = { params: Promise<{ userId: string }> }

export default async function EditProfilePage({ params }: Props) {
  const { userId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')
  // Only the account owner can edit their own profile.
  if (user.id !== userId) notFound()

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, handle, bio, image')
    .eq('id', userId)
    .single()

  if (!profile) notFound()

  return (
    <div className="flex flex-col min-h-full">
      <div className="flex items-center gap-2 px-4 pt-6">
        <Link
          href={`/profile/${userId}`}
          className="flex items-center justify-center size-9 rounded-full text-muted-foreground hover:bg-secondary transition-colors"
          aria-label="Back to profile"
        >
          <ArrowLeft size={18} />
        </Link>
        <h1 className="text-lg font-semibold text-foreground">Edit profile</h1>
      </div>

      <ProfileEditForm
        userId={userId}
        initialName={profile.name ?? ''}
        initialHandle={profile.handle ?? ''}
        initialBio={profile.bio ?? ''}
        initialImage={profile.image}
      />
    </div>
  )
}
