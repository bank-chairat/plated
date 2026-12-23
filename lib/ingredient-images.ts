export const DEFAULT_INGREDIENT_IMAGE = '/ingredients/default.jpg'

export type IngredientImageMatch = {
  src: string
  /** True when nothing matched and we fell back to the generic default
   * image — lets callers show a subtler treatment if they want to
   * distinguish "generic" from "specific photo" without changing size. */
  isDefault: boolean
}

// Keyword -> image path, mirroring ingredient-icons.ts's structure but
// mapped to the specific photo set from the batch-generation list
// (see ingredient-image-batches.md) instead of broad category icons.
// Order matters: more specific keywords should come before broader ones.
// File paths assume /public/ingredients/<slug>.jpg for each entry below —
// swap the extension here if you export a different format (png/webp).
const RULES: { image: string; keywords: string[] }[] = [
  // Protein
  { image: '/ingredients/chicken-breast.jpg', keywords: ['chicken breast'] },
  { image: '/ingredients/chicken-thighs.jpg', keywords: ['chicken thigh'] },
  { image: '/ingredients/chicken-drumsticks.jpg', keywords: ['drumstick'] },
  { image: '/ingredients/whole-chicken.jpg', keywords: ['whole chicken'] },
  { image: '/ingredients/chicken-breast.jpg', keywords: ['chicken'] },
  { image: '/ingredients/ground-turkey.jpg', keywords: ['ground turkey'] },
  { image: '/ingredients/turkey-breast.jpg', keywords: ['turkey'] },
  { image: '/ingredients/duck-breast.jpg', keywords: ['duck'] },
  { image: '/ingredients/ground-beef.jpg', keywords: ['ground beef', 'mince'] },
  { image: '/ingredients/beef-steak.jpg', keywords: ['steak'] },
  { image: '/ingredients/beef-brisket.jpg', keywords: ['brisket'] },
  { image: '/ingredients/beef-steak.jpg', keywords: ['beef'] },
  { image: '/ingredients/pork-tenderloin.jpg', keywords: ['pork tenderloin'] },
  { image: '/ingredients/pork-chops.jpg', keywords: ['pork chop', 'pork'] },
  { image: '/ingredients/bacon.jpg', keywords: ['bacon'] },
  { image: '/ingredients/sausage.jpg', keywords: ['sausage'] },
  { image: '/ingredients/ham.jpg', keywords: ['ham'] },
  { image: '/ingredients/lamb-chops.jpg', keywords: ['lamb'] },
  { image: '/ingredients/salmon-fillet.jpg', keywords: ['salmon'] },
  { image: '/ingredients/cod-fillet.jpg', keywords: ['cod'] },
  { image: '/ingredients/tuna-steak.jpg', keywords: ['tuna'] },
  { image: '/ingredients/shrimp.jpg', keywords: ['shrimp', 'prawn'] },
  { image: '/ingredients/crab-legs.jpg', keywords: ['crab'] },
  { image: '/ingredients/scallops.jpg', keywords: ['scallop'] },
  { image: '/ingredients/mussels.jpg', keywords: ['mussel'] },
  { image: '/ingredients/clams.jpg', keywords: ['clam'] },
  { image: '/ingredients/squid.jpg', keywords: ['squid', 'calamari'] },
  { image: '/ingredients/eggs.jpg', keywords: ['egg'] },
  { image: '/ingredients/tofu-block.jpg', keywords: ['tofu'] },

  // Dairy
  { image: '/ingredients/whole-milk.jpg', keywords: ['milk'] },
  { image: '/ingredients/butter-stick.jpg', keywords: ['butter'] },
  { image: '/ingredients/heavy-cream.jpg', keywords: ['cream'] },
  { image: '/ingredients/plain-yogurt.jpg', keywords: ['yogurt', 'yoghurt'] },
  { image: '/ingredients/mozzarella-ball.jpg', keywords: ['mozzarella'] },
  { image: '/ingredients/parmesan-wedge.jpg', keywords: ['parmesan'] },
  { image: '/ingredients/cheddar-block.jpg', keywords: ['cheddar'] },
  { image: '/ingredients/cream-cheese.jpg', keywords: ['cream cheese'] },
  { image: '/ingredients/sour-cream.jpg', keywords: ['sour cream'] },
  { image: '/ingredients/feta-cheese.jpg', keywords: ['feta'] },
  { image: '/ingredients/cheddar-block.jpg', keywords: ['cheese'] },

  // Fruit
  { image: '/ingredients/apple.jpg', keywords: ['apple'] },
  { image: '/ingredients/banana.jpg', keywords: ['banana', 'plantain'] },
  { image: '/ingredients/orange.jpg', keywords: ['orange'] },
  { image: '/ingredients/lemon.jpg', keywords: ['lemon'] },
  { image: '/ingredients/lime.jpg', keywords: ['lime'] },
  { image: '/ingredients/grapefruit.jpg', keywords: ['grapefruit'] },
  { image: '/ingredients/grapes.jpg', keywords: ['grape', 'raisin'] },
  { image: '/ingredients/strawberries.jpg', keywords: ['strawberr'] },
  { image: '/ingredients/blueberries.jpg', keywords: ['blueberr'] },
  { image: '/ingredients/raspberries.jpg', keywords: ['raspberr'] },
  { image: '/ingredients/cherries.jpg', keywords: ['cherry', 'cherries'] },
  { image: '/ingredients/pear.jpg', keywords: ['pear'] },
  { image: '/ingredients/avocado.jpg', keywords: ['avocado'] },
  { image: '/ingredients/mango.jpg', keywords: ['mango'] },
  { image: '/ingredients/pineapple.jpg', keywords: ['pineapple'] },
  { image: '/ingredients/watermelon.jpg', keywords: ['watermelon'] },
  { image: '/ingredients/peach.jpg', keywords: ['peach'] },
  { image: '/ingredients/kiwi.jpg', keywords: ['kiwi'] },

  // Vegetables
  { image: '/ingredients/carrot.jpg', keywords: ['carrot'] },
  { image: '/ingredients/celery.jpg', keywords: ['celery'] },
  { image: '/ingredients/broccoli.jpg', keywords: ['broccoli'] },
  { image: '/ingredients/cauliflower.jpg', keywords: ['cauliflower'] },
  { image: '/ingredients/zucchini.jpg', keywords: ['zucchini', 'courgette'] },
  { image: '/ingredients/yellow-squash.jpg', keywords: ['squash'] },
  { image: '/ingredients/bell-pepper.jpg', keywords: ['bell pepper', 'pepper'] },
  { image: '/ingredients/cucumber.jpg', keywords: ['cucumber'] },
  { image: '/ingredients/tomato.jpg', keywords: ['tomato'] },
  { image: '/ingredients/sweet-potato.jpg', keywords: ['sweet potato'] },
  { image: '/ingredients/potato.jpg', keywords: ['potato'] },
  { image: '/ingredients/red-onion.jpg', keywords: ['red onion'] },
  { image: '/ingredients/yellow-onion.jpg', keywords: ['onion'] },
  { image: '/ingredients/garlic.jpg', keywords: ['garlic'] },
  { image: '/ingredients/ginger.jpg', keywords: ['ginger'] },
  { image: '/ingredients/mushrooms.jpg', keywords: ['mushroom'] },
  { image: '/ingredients/corn.jpg', keywords: ['corn'] },
  { image: '/ingredients/asparagus.jpg', keywords: ['asparagus'] },
  { image: '/ingredients/cabbage.jpg', keywords: ['cabbage', 'slaw'] },
  { image: '/ingredients/kale.jpg', keywords: ['kale'] },
  { image: '/ingredients/spinach.jpg', keywords: ['spinach'] },
  { image: '/ingredients/romaine-lettuce.jpg', keywords: ['lettuce', 'romaine', 'salad'] },
  { image: '/ingredients/arugula.jpg', keywords: ['arugula', 'rocket'] },
  { image: '/ingredients/green-beans.jpg', keywords: ['green bean'] },
  { image: '/ingredients/peas.jpg', keywords: ['pea'] },
  { image: '/ingredients/beets.jpg', keywords: ['beet'] },
  { image: '/ingredients/brussels-sprouts.jpg', keywords: ['brussels sprout'] },

  // Herbs & aromatics
  { image: '/ingredients/parsley.jpg', keywords: ['parsley'] },
  { image: '/ingredients/basil.jpg', keywords: ['basil'] },
  { image: '/ingredients/cilantro.jpg', keywords: ['cilantro', 'coriander'] },
  { image: '/ingredients/mint.jpg', keywords: ['mint'] },
  { image: '/ingredients/thyme.jpg', keywords: ['thyme'] },
  { image: '/ingredients/rosemary.jpg', keywords: ['rosemary'] },
  { image: '/ingredients/oregano.jpg', keywords: ['oregano'] },
  { image: '/ingredients/dill.jpg', keywords: ['dill'] },
  { image: '/ingredients/scallions.jpg', keywords: ['scallion', 'green onion'] },

  // Grains & starches
  { image: '/ingredients/white-rice.jpg', keywords: ['rice'] },
  { image: '/ingredients/pasta.jpg', keywords: ['pasta', 'noodle'] },
  { image: '/ingredients/bread-loaf.jpg', keywords: ['bread loaf', 'loaf'] },
  { image: '/ingredients/bread-slices.jpg', keywords: ['bread'] },
  { image: '/ingredients/flour-tortillas.jpg', keywords: ['tortilla'] },
  { image: '/ingredients/rolled-oats.jpg', keywords: ['oat'] },
  { image: '/ingredients/quinoa.jpg', keywords: ['quinoa'] },
  { image: '/ingredients/pizza-dough.jpg', keywords: ['dough'] },
  { image: '/ingredients/couscous.jpg', keywords: ['couscous'] },

  // Pantry & condiments
  { image: '/ingredients/olive-oil.jpg', keywords: ['olive oil'] },
  { image: '/ingredients/vegetable-oil.jpg', keywords: ['vegetable oil', 'oil'] },
  { image: '/ingredients/vinegar.jpg', keywords: ['vinegar'] },
  { image: '/ingredients/soy-sauce.jpg', keywords: ['soy sauce'] },
  { image: '/ingredients/honey.jpg', keywords: ['honey'] },
  { image: '/ingredients/maple-syrup.jpg', keywords: ['maple syrup', 'syrup'] },
  { image: '/ingredients/ketchup.jpg', keywords: ['ketchup'] },
  { image: '/ingredients/mustard.jpg', keywords: ['mustard'] },
  { image: '/ingredients/mayonnaise.jpg', keywords: ['mayonnaise', 'mayo'] },
  { image: '/ingredients/hot-sauce.jpg', keywords: ['hot sauce'] },
  { image: '/ingredients/broth.jpg', keywords: ['broth', 'stock'] },
  { image: '/ingredients/sugar.jpg', keywords: ['brown sugar'] },
  { image: '/ingredients/sugar.jpg', keywords: ['sugar'] },
  { image: '/ingredients/chocolate-chips.jpg', keywords: ['chocolate'] },
  { image: '/ingredients/vanilla-extract.jpg', keywords: ['vanilla'] },
  { image: '/ingredients/flour.jpg', keywords: ['flour'] },
  { image: '/ingredients/baking-powder.jpg', keywords: ['baking powder', 'baking soda'] },
  { image: '/ingredients/salt.jpg', keywords: ['salt'] },
]

/**
 * Best-effort image lookup for an ingredient name, based on keyword
 * matching against the batch-generated photo set. Falls back to a
 * generic default image when nothing matches, at the same size/weight
 * as a real photo — this is a heuristic, not an exhaustive food
 * taxonomy, so expect gaps on unusual ingredient names until more
 * photos are generated and added here.
 */
export function getIngredientImage(name: string): IngredientImageMatch {
  const lower = name.toLowerCase()
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return { src: rule.image, isDefault: false }
    }
  }
  return { src: DEFAULT_INGREDIENT_IMAGE, isDefault: true }
}
