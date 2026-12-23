'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { BackButton, FACTS } from '@/components/recipe-parts'
import { AVATARS } from '@/lib/avatars'

type Props = {
  userId: string
  initialName: string
  initialHandle: string
  initialBio: string
  initialImage: string | null
  /** Called to dismiss this form. When embedded in a BottomSheet, this
   * just closes the sheet. Left undefined for the standalone
   * /profile/[userId]/edit page fallback, which navigates back instead. */
  onClose?: () => void
}

export default function ProfileEditForm({
  userId,
  initialName,
  initialHandle,
  initialBio,
  initialImage,
  onClose,
}: Props) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(initialName ?? '')
  const [handle, setHandle] = useState(initialHandle ?? '')
  const [bio, setBio] = useState(initialBio ?? '')
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initialImage)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  async function handleSave() {
    const trimmedName = name.trim()
    const trimmedHandle = (handle ?? '').trim().replace(/^@/, '')

    if (!trimmedName) {
      setError('Name is required.')
      return
    }

    setSaving(true)
    setError(null)
    const supabase = createClient()

    let imageUrl = avatarFile ? initialImage : avatarPreview

    if (avatarFile) {
      const path = `${userId}/avatar`
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, avatarFile, { upsert: true, contentType: avatarFile.type })

      if (uploadError) {
        console.error('Failed to upload avatar:', uploadError)
        setError(uploadError.message || 'Could not upload your photo.')
        setSaving(false)
        return
      }

      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(path)
      // Cache-bust so the new image actually shows instead of a cached old one.
      imageUrl = `${publicUrlData.publicUrl}?updated=${Date.now()}`
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        name: trimmedName,
        handle: trimmedHandle ? `@${trimmedHandle}` : null,
        bio: bio.trim() || null,
        image: imageUrl,
      })
      .eq('id', userId)

    setSaving(false)

    if (updateError) {
      console.error('Failed to update profile:', updateError)
      if (updateError.code === '23505') {
        setError('That handle is already taken — try another one.')
      } else {
        setError(updateError.message || 'Could not save your changes.')
      }
      return
    }

    if (onClose) onClose()
    else router.push(`/profile/${userId}`)
    router.refresh()
  }

  function choosePicture(src: string) {
    setAvatarFile(null)
    setAvatarPreview(src)
  }

  const label = `mb-1 block ${FACTS}`
  const field = 'w-full border-b border-border bg-transparent pb-2 font-light text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-foreground'

  return (
    <div className="relative [container-type:inline-size]">
      {/* The same corner as on the profile, so you see how it will look. */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        aria-label="Use your own photo"
        className="absolute -right-6 top-0 flex size-[65cqw] max-h-80 max-w-80 -translate-y-[13.4cqw] translate-x-[13.4cqw] items-center justify-center overflow-hidden rounded-full bg-secondary"
      >
        {avatarPreview ? (
          <Image src={avatarPreview} alt="" fill className="object-cover" />
        ) : (
          <span className="select-none pt-[8cqw] font-serif text-[22cqw] font-light leading-none text-foreground">{name ? name[0].toUpperCase() : '?'}</span>
        )}
      </button>
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />

      <div className="relative -ml-3 w-fit pt-[max(0.75rem,env(safe-area-inset-top))]"><BackButton onClick={() => (onClose ? onClose() : router.back())} /></div>

      <label className="relative mt-3 block w-[50cqw]">
        <span className={label}>Name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" className={`${field} font-serif text-[2rem] leading-tight tracking-tight`} />
      </label>

      <div className="mt-10 flex items-baseline justify-between gap-4">
        <h2 className="font-serif text-xl font-light text-foreground">Pick a slice</h2>
        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex h-11 items-center gap-1.5 text-[15px] text-foreground">
          Use your own photo
          <ArrowRight size={16} strokeWidth={1.5} />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-x-4 gap-y-3.5">
        {AVATARS.map((avatar) => {
          const on = avatarPreview === avatar.src
          return (
            <button key={avatar.name} type="button" aria-label={avatar.name} aria-pressed={on} onClick={() => choosePicture(avatar.src)} className={`relative aspect-square rounded-full border transition-colors ${on ? 'border-foreground' : 'border-transparent'}`}>
              <span className="absolute inset-[4px] overflow-hidden rounded-full"><Image src={avatar.src} alt="" fill className="object-cover" /></span>
            </button>
          )
        })}
      </div>

      <label className="mt-9 block">
        <span className={label}>Username</span>
        <span className="flex items-baseline border-b border-border text-[17px] font-light focus-within:border-foreground">
          <span className="text-muted-foreground">@</span>
          <input value={(handle ?? '').replace(/^@/, '')} onChange={(event) => setHandle(event.target.value)} placeholder="yourname" className="min-w-0 flex-1 bg-transparent pb-2 font-light text-foreground outline-none placeholder:text-muted-foreground/60" />
        </span>
      </label>

      <label className="mt-6 block">
        <span className={label}>Bio</span>
        <textarea value={bio} onChange={(event) => setBio(event.target.value)} placeholder="How do you cook?" rows={2} className={`${field} resize-none text-[17px] leading-snug`} />
      </label>

      {error && <p role="alert" className="mt-4 text-[15px] font-light text-destructive">{error}</p>}

      <div className="mt-3 flex justify-end">
        <button type="button" onClick={handleSave} disabled={saving} className="flex h-12 items-center gap-1.5 text-[15px] text-foreground disabled:opacity-50">
          {saving ? 'Saving' : 'Save'}
          <ArrowRight size={16} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
