let rowIdCounter = 0

export function nextRecipeRowId() {
  rowIdCounter += 1

  return `row-${rowIdCounter}`
}

export function createIngredientId() {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID()
  }

  return `ingredient-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`
}
