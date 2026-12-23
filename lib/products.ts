export interface Product {
  id: string
  name: string
  description: string
  priceInCents: number
  interval: 'month' | 'year' | null
}

// Source of truth for all purchasable products.
// Prices are validated server-side — never trust client-submitted amounts.
export const PRODUCTS: Product[] = [
  {
    id: 'premium-monthly',
    name: 'Plated Premium',
    description: 'Unlimited recipe unlocks, every month.',
    priceInCents: 999, // $9.99/mo
    interval: 'month',
  },
]

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}
