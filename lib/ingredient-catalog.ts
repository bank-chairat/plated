// Fixed ingredient catalog. Used by the groceries "add" sheet and by
// recipe creation, so both draw from the same known set of ingredients.
// Swap in a real/expandable dataset later — for now this is intentionally
// small and hand-picked.

export const CATEGORY_ORDER = ['Produce', 'Protein', 'Dairy', 'Grains', 'Spices', 'Other']

export type CatalogIngredient = { name: string; category: string }

export const INGREDIENT_CATALOG: CatalogIngredient[] = [
  { name: 'Yellow onion', category: 'Produce' },
  { name: 'Red onion', category: 'Produce' },
  { name: 'Garlic cloves', category: 'Produce' },
  { name: 'Carrots', category: 'Produce' },
  { name: 'Celery', category: 'Produce' },
  { name: 'Russet potatoes', category: 'Produce' },
  { name: 'Sweet potato', category: 'Produce' },
  { name: 'Avocado', category: 'Produce' },
  { name: 'Lime', category: 'Produce' },
  { name: 'Lemon', category: 'Produce' },
  { name: 'Spinach', category: 'Produce' },
  { name: 'Mushrooms', category: 'Produce' },
  { name: 'Chicken breast', category: 'Protein' },
  { name: 'Ground beef', category: 'Protein' },
  { name: 'Cod fillets', category: 'Protein' },
  { name: 'Shrimp', category: 'Protein' },
  { name: 'Eggs', category: 'Protein' },
  { name: 'Black beans', category: 'Protein' },
  { name: 'Tofu', category: 'Protein' },
  { name: 'Butter', category: 'Dairy' },
  { name: 'Milk', category: 'Dairy' },
  { name: 'Sharp cheddar cheese', category: 'Dairy' },
  { name: 'Feta cheese', category: 'Dairy' },
  { name: 'Parmesan', category: 'Dairy' },
  { name: 'Greek yogurt', category: 'Dairy' },
  { name: 'Arborio rice', category: 'Grains' },
  { name: 'Jasmine rice', category: 'Grains' },
  { name: 'Couscous', category: 'Grains' },
  { name: 'Corn tortillas', category: 'Grains' },
  { name: 'Spaghetti', category: 'Grains' },
  { name: 'Bread', category: 'Grains' },
  { name: 'Black pepper', category: 'Spices' },
  { name: 'Paprika', category: 'Spices' },
  { name: 'Cumin', category: 'Spices' },
  { name: 'Dried thyme', category: 'Spices' },
  { name: 'Cinnamon', category: 'Spices' },
  { name: 'Chili flakes', category: 'Spices' },
  { name: 'Olive oil', category: 'Other' },
  { name: 'Chicken broth', category: 'Other' },
  { name: 'Soy sauce', category: 'Other' },
  { name: 'Honey', category: 'Other' },
  { name: 'Canned tomatoes', category: 'Other' },
]
