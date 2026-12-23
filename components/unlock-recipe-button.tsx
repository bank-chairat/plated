'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Lock, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'

type Props = {
  recipeId: string
  userId: string
  isPremium?: boolean
}

export default function UnlockRecipeButton({ recipeId, userId, isPremium = false }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleUnlock() {
    setLoading(true)
    setError(null)
    const supabase = createClient()

    const { data, error: rpcError } = await supabase.rpc('unlock_recipe', { p_recipe_id: recipeId })

    if (rpcError) {
      console.error('Failed to unlock recipe:', rpcError)
      setError('Could not unlock this recipe. Please try again.')
      setLoading(false)
      return
    }

    if (data && data.success === false && data.error === 'no_unlocks') {
      setError("You're out of unlocks for now. They reset daily.")
      setLoading(false)
      return
    }

    router.refresh()
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <Button onClick={handleUnlock} disabled={loading} size="lg">
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Unlocking...
          </>
        ) : (
          <>
            <Lock size={15} />
            {isPremium ? 'Unlock this recipe' : 'Unlock this recipe (1 of today\'s)'}
          </>
        )}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
