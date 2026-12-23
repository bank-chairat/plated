import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import RecipeReviewsSection from '@/components/recipe-reviews-section'
import { ArrowLeft } from 'lucide-react'

type Props = { params: Promise<{ recipeId: string }> }

export default async function RecipeReviewsPage({ params }: Props) {
  const { recipeId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const [{ data: recipeRow }, { data: reviewRows }] = await Promise.all([
    supabase.from('recipes').select('id, title, user_id').eq('id', recipeId).single(),
    supabase.from('reviews').select('*').eq('recipe_id', recipeId),
  ])

  if (!recipeRow) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-16 text-center">
        <div>
          <p className="font-semibold text-foreground">Recipe not found</p>
          <Link href="/discover" className="text-sm text-primary underline mt-2 block">
            Back to Discover
          </Link>
        </div>
      </div>
    )
  }

  const isOwner = recipeRow.user_id === user.id
  const allReviews = reviewRows ?? []
  const reviewerIds = [...new Set([...allReviews.map((r) => r.user_id), user.id])]
  const { data: reviewerProfiles } = reviewerIds.length
    ? await supabase.from('profiles').select('id, name, image').in('id', reviewerIds)
    : { data: [] }
  const reviewerProfileMap = Object.fromEntries((reviewerProfiles ?? []).map((p) => [p.id, p]))
  const currentUserImage = reviewerProfileMap[user.id]?.image ?? null

  const withNames = allReviews.map((r) => ({
    ...r,
    reviewerName: r.user_id === user.id ? 'You' : (reviewerProfileMap[r.user_id]?.name ?? 'Unknown'),
    reviewerImage: r.user_id === user.id ? currentUserImage : (reviewerProfileMap[r.user_id]?.image ?? null),
  }))
  const authorNote = withNames.find((r) => r.is_author_note) ?? null
  const starReviews = withNames.filter((r) => !r.is_author_note)
  const comments = starReviews.filter((r) => r.comment != null)
  const myReview = starReviews.find((r) => r.user_id === user.id && r.rating != null) ?? null

  return (
    <div className="flex flex-col min-h-full">
      <div className="flex items-center gap-3 px-4 py-4 border-b border-border">
        <Link
          href={`/recipe/${recipeId}`}
          aria-label="Back to recipe"
          className="flex items-center justify-center size-8 rounded-full bg-secondary text-foreground"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Reviews for</p>
          <h1 className="text-base font-semibold text-foreground truncate">{recipeRow.title}</h1>
        </div>
      </div>

      <div className="flex-1 px-4 py-5">
        <RecipeReviewsSection
          recipeId={recipeRow.id}
          userId={user.id}
          isOwner={isOwner}
          comments={comments}
          authorNote={authorNote}
          myReview={myReview}
          currentUserImage={currentUserImage}
        />
      </div>
    </div>
  )
}
