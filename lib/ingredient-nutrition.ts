// Nutrition per 100g for every ingredient in the fixed catalog
// (lib/ingredient-catalog.ts). Rough, USDA-reference-style values — good
// enough for an approximate per-recipe estimate, not lab-accurate.
//
// gramsPerPiece is only set for ingredients someone would realistically
// measure by count ("2 eggs," "3 garlic cloves") rather than weight or
// volume — used when a recipe's unit is 'piece'. Everything else relies
// on the generic weight/volume conversions in lib/unit-conversion.ts.

export type IngredientNutrition = {
  caloriesPer100g: number
  proteinGPer100g: number
  carbsGPer100g: number
  fatGPer100g: number
  gramsPerPiece?: number
}

export const INGREDIENT_NUTRITION: Record<string, IngredientNutrition> = {
  'Yellow onion': { caloriesPer100g: 40, proteinGPer100g: 1.1, carbsGPer100g: 9.3, fatGPer100g: 0.1, gramsPerPiece: 150 },
  'Red onion': { caloriesPer100g: 40, proteinGPer100g: 1.1, carbsGPer100g: 9.3, fatGPer100g: 0.1, gramsPerPiece: 150 },
  'Garlic cloves': { caloriesPer100g: 149, proteinGPer100g: 6.4, carbsGPer100g: 33, fatGPer100g: 0.5, gramsPerPiece: 3 },
  'Carrots': { caloriesPer100g: 41, proteinGPer100g: 0.9, carbsGPer100g: 9.6, fatGPer100g: 0.2, gramsPerPiece: 60 },
  'Celery': { caloriesPer100g: 16, proteinGPer100g: 0.7, carbsGPer100g: 3, fatGPer100g: 0.2, gramsPerPiece: 40 },
  'Russet potatoes': { caloriesPer100g: 77, proteinGPer100g: 2, carbsGPer100g: 17, fatGPer100g: 0.1, gramsPerPiece: 170 },
  'Sweet potato': { caloriesPer100g: 86, proteinGPer100g: 1.6, carbsGPer100g: 20, fatGPer100g: 0.1, gramsPerPiece: 130 },
  'Avocado': { caloriesPer100g: 160, proteinGPer100g: 2, carbsGPer100g: 8.5, fatGPer100g: 14.7, gramsPerPiece: 200 },
  'Lime': { caloriesPer100g: 30, proteinGPer100g: 0.7, carbsGPer100g: 10.5, fatGPer100g: 0.2, gramsPerPiece: 67 },
  'Lemon': { caloriesPer100g: 29, proteinGPer100g: 1.1, carbsGPer100g: 9.3, fatGPer100g: 0.3, gramsPerPiece: 58 },
  'Spinach': { caloriesPer100g: 23, proteinGPer100g: 2.9, carbsGPer100g: 3.6, fatGPer100g: 0.4 },
  'Mushrooms': { caloriesPer100g: 22, proteinGPer100g: 3.1, carbsGPer100g: 3.3, fatGPer100g: 0.3 },
  'Chicken breast': { caloriesPer100g: 165, proteinGPer100g: 31, carbsGPer100g: 0, fatGPer100g: 3.6 },
  'Ground beef': { caloriesPer100g: 254, proteinGPer100g: 26, carbsGPer100g: 0, fatGPer100g: 17 },
  'Cod fillets': { caloriesPer100g: 82, proteinGPer100g: 18, carbsGPer100g: 0, fatGPer100g: 0.7 },
  'Shrimp': { caloriesPer100g: 99, proteinGPer100g: 24, carbsGPer100g: 0.2, fatGPer100g: 0.3 },
  'Eggs': { caloriesPer100g: 155, proteinGPer100g: 13, carbsGPer100g: 1.1, fatGPer100g: 11, gramsPerPiece: 50 },
  'Black beans': { caloriesPer100g: 132, proteinGPer100g: 8.9, carbsGPer100g: 24, fatGPer100g: 0.5 },
  'Tofu': { caloriesPer100g: 76, proteinGPer100g: 8, carbsGPer100g: 1.9, fatGPer100g: 4.8 },
  'Butter': { caloriesPer100g: 717, proteinGPer100g: 0.9, carbsGPer100g: 0.1, fatGPer100g: 81 },
  'Milk': { caloriesPer100g: 61, proteinGPer100g: 3.2, carbsGPer100g: 4.8, fatGPer100g: 3.3 },
  'Sharp cheddar cheese': { caloriesPer100g: 403, proteinGPer100g: 25, carbsGPer100g: 1.3, fatGPer100g: 33 },
  'Feta cheese': { caloriesPer100g: 264, proteinGPer100g: 14, carbsGPer100g: 4.1, fatGPer100g: 21 },
  'Parmesan': { caloriesPer100g: 431, proteinGPer100g: 38, carbsGPer100g: 4.1, fatGPer100g: 29 },
  'Greek yogurt': { caloriesPer100g: 73, proteinGPer100g: 10, carbsGPer100g: 3.9, fatGPer100g: 1.9 },
  'Arborio rice': { caloriesPer100g: 358, proteinGPer100g: 6.7, carbsGPer100g: 79, fatGPer100g: 0.6 },
  'Jasmine rice': { caloriesPer100g: 356, proteinGPer100g: 6.6, carbsGPer100g: 80, fatGPer100g: 0.6 },
  'Couscous': { caloriesPer100g: 376, proteinGPer100g: 12.8, carbsGPer100g: 77, fatGPer100g: 0.6 },
  'Corn tortillas': { caloriesPer100g: 218, proteinGPer100g: 5.7, carbsGPer100g: 45, fatGPer100g: 2.9, gramsPerPiece: 26 },
  'Spaghetti': { caloriesPer100g: 371, proteinGPer100g: 13, carbsGPer100g: 74, fatGPer100g: 1.5 },
  'Bread': { caloriesPer100g: 265, proteinGPer100g: 9, carbsGPer100g: 49, fatGPer100g: 3.2, gramsPerPiece: 30 },
  'Black pepper': { caloriesPer100g: 251, proteinGPer100g: 10.4, carbsGPer100g: 64, fatGPer100g: 3.3 },
  'Paprika': { caloriesPer100g: 282, proteinGPer100g: 14.1, carbsGPer100g: 54, fatGPer100g: 13 },
  'Cumin': { caloriesPer100g: 375, proteinGPer100g: 17.8, carbsGPer100g: 44, fatGPer100g: 22.3 },
  'Dried thyme': { caloriesPer100g: 276, proteinGPer100g: 9.1, carbsGPer100g: 63.9, fatGPer100g: 7.4 },
  'Cinnamon': { caloriesPer100g: 247, proteinGPer100g: 4, carbsGPer100g: 80.6, fatGPer100g: 1.2 },
  'Chili flakes': { caloriesPer100g: 282, proteinGPer100g: 12, carbsGPer100g: 49.7, fatGPer100g: 14.3 },
  'Olive oil': { caloriesPer100g: 884, proteinGPer100g: 0, carbsGPer100g: 0, fatGPer100g: 100 },
  'Chicken broth': { caloriesPer100g: 4, proteinGPer100g: 0.6, carbsGPer100g: 0.3, fatGPer100g: 0.1 },
  'Soy sauce': { caloriesPer100g: 53, proteinGPer100g: 8, carbsGPer100g: 4.9, fatGPer100g: 0.1 },
  'Honey': { caloriesPer100g: 304, proteinGPer100g: 0.3, carbsGPer100g: 82.4, fatGPer100g: 0 },
  'Canned tomatoes': { caloriesPer100g: 18, proteinGPer100g: 0.9, carbsGPer100g: 4.2, fatGPer100g: 0.2 },
}
