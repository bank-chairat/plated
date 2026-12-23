// Looks up a scanned barcode against Open Food Facts (free, open, no API
// key needed — https://world.openfoodfacts.org). Chosen over a paid
// barcode-lookup API since this is food-specific and this is a food app,
// and there's no budget/account setup needed to get started.
//
// Coverage is crowdsourced, so plenty of real products won't be found —
// callers should treat a null result as "let the person type the name
// themselves," never as an error to block on.

import { CATEGORY_ORDER } from '@/lib/ingredient-catalog'

export type ScannedProduct = {
  barcode: string
  name: string
  /** Best-guess bucket from CATEGORY_ORDER, defaulting to 'Other' when
   * Open Food Facts' own (much more granular) category data doesn't
   * clearly map to one of ours. */
  category: string
  /** Product photo, when Open Food Facts has one — purely a nice-to-have
   * for the confirm step, never required. */
  imageUrl: string | null
}

// Open Food Facts' category tags are far more granular than our six
// buckets (e.g. "en:breakfast-cereals", "en:cheeses") — this maps by
// keyword rather than trying to enumerate every possible tag.
const CATEGORY_KEYWORDS: { category: string; keywords: string[] }[] = [
  { category: 'Produce', keywords: ['fruit', 'vegetable', 'produce', 'salad'] },
  {
    category: 'Protein',
    keywords: ['meat', 'poultry', 'fish', 'seafood', 'egg', 'legume', 'bean', 'tofu', 'plant-based-protein'],
  },
  { category: 'Dairy', keywords: ['dairy', 'cheese', 'milk', 'yogurt', 'yoghurt', 'butter', 'cream'] },
  {
    category: 'Grains',
    keywords: ['cereal', 'bread', 'pasta', 'rice', 'grain', 'flour', 'noodle', 'tortilla', 'oat'],
  },
  { category: 'Spices', keywords: ['spice', 'herb', 'seasoning', 'condiment', 'sauce'] },
]

function guessCategory(offCategoriesTag: string | undefined): string {
  if (!offCategoriesTag) return 'Other'
  const lower = offCategoriesTag.toLowerCase()
  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((k) => lower.includes(k))) return category
  }
  return 'Other'
}

/**
 * Looks up a barcode. Returns null for "not found" (a very common,
 * expected outcome given crowdsourced coverage) as well as for network/
 * parse failures — callers shouldn't need to distinguish those cases,
 * both mean "fall back to manual entry."
 */
export async function lookupProductByBarcode(barcode: string): Promise<ScannedProduct | null> {
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`,
      { headers: { 'User-Agent': 'Plated - Recipe App' } },
    )
    if (!res.ok) return null

    const data = await res.json()
    if (data.status !== 1 || !data.product) return null

    const product = data.product
    const name: string | undefined = product.product_name || product.product_name_en
    if (!name) return null

    return {
      barcode,
      name,
      category: guessCategory(product.categories_tags?.[0]),
      imageUrl: product.image_front_small_url ?? product.image_url ?? null,
    }
  } catch {
    return null
  }
}

// Re-exported so callers building a manual-entry fallback UI can reuse
// the same category list without a second import path.
export { CATEGORY_ORDER }
