'use client'

import { useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { useAppToast } from '@/components/app-toast'
import BarcodeScanner from '@/components/barcode-scanner'
import {
  lookupProductByBarcode,
  type ScannedProduct,
} from '@/lib/product-lookup'
import {
  CATEGORY_ORDER as categoryOrder,
} from '@/lib/ingredient-catalog'
import {
  type RecipeUnit,
} from '@/lib/unit-conversion'

import type {
  BoughtItem,
  DeleteTarget,
  GroceryItem,
  PantryItem,
  PlannedRecipe,
  PlannedShoppingItem,
} from '../../../lib/groceries/groceries-types'

import {
  amountInWords,
  formatBaseAmount,
  fromBaseAmount,
  roundAmount,
} from '../../../lib/groceries/groceries-utils'

import BottomSheet from '@/components/bottom-sheet'
import EmptyPlate from '@/components/empty-plate'
import RecipeSheetContent from '@/components/recipe-sheet-content'
import PlanPlates from '@/components/groceries/plan-plates'
import PantryList from '@/components/groceries/pantry-list'
import DeleteConfirmationSheet from '@/components/groceries/delete-confirmation-sheet'
import ServingsSheet from '@/components/groceries/servings-sheet'
import GroceriesAlerts from '@/components/groceries/groceries-alerts'
import GroceriesTabs from '@/components/groceries/groceries-tabs'
import AddItemSheet from '@/components/groceries/add-item-sheet'
import AmountSheet from '@/components/groceries/amount-sheet'
import BarcodeConfirmSheet from '@/components/groceries/barcode-confirm-sheet'
import GroceriesLoading from '@/components/groceries/groceries-loading'

import { useGroceries } from '../../../lib/groceries/use-groceries'

export default function GroceriesPage() {
  const { showToast } = useAppToast()

  const groceries = useGroceries()

  const {
    tab,
    setTab,
    userId,

    groceryList,
    setGroceryList,

    pantry,
    setPantry,

    mealPlan,
    setMealPlan,

    loading,
    loadError,

    actionError,
    setActionError,

    pantrySorted,
    useFirst,
    useFirstDish,
    plannedShoppingItems,

    activeNames,
    hasGroceryContent,
  } = groceries

  const [bought, setBought] = useState<BoughtItem[]>([])
  const [openRecipeId, setOpenRecipeId] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)
  const [adding, setAdding] = useState(false)

  const [selectedItem, setSelectedItem] = useState<{
    name: string
    category: string
  } | null>(null)

  const [quantityInput, setQuantityInput] =
    useState('1')

  const [selectedUnit, setSelectedUnit] =
    useState<RecipeUnit>('piece')

  const [amountOpen, setAmountOpen] =
    useState(false)

  const [
    selectedMealPlanRecipe,
    setSelectedMealPlanRecipe,
  ] = useState<PlannedRecipe | null>(null)

  const [servingsSheetOpen, setServingsSheetOpen] =
    useState(false)

  const [savingServings, setSavingServings] =
    useState(false)

  const [deleteTarget, setDeleteTarget] =
    useState<DeleteTarget>(null)

  const [removingIds, setRemovingIds] =
    useState<Set<string>>(new Set())

  const EXIT_ANIMATION_MS = 260

  function animateThenRun(
    id: string,
    action: () => void,
  ) {
    setRemovingIds((previous) =>
      new Set(previous).add(id),
    )

    window.setTimeout(action, EXIT_ANIMATION_MS)
  }


  function openAdd() {
    setAddOpen(true)
  }

  const [scannerOpen, setScannerOpen] =
    useState(false)

  const [scanLookupLoading, setScanLookupLoading] =
    useState(false)

  const [scannedBarcode, setScannedBarcode] =
    useState<string | null>(null)

  const [scanImageUrl, setScanImageUrl] =
    useState<string | null>(null)

  const [confirmName, setConfirmName] =
    useState('')

  const [confirmCategory, setConfirmCategory] =
    useState(categoryOrder[0])

  const [confirmQuantity, setConfirmQuantity] =
    useState('1')

  const [confirmUnit, setConfirmUnit] =
    useState<RecipeUnit>('piece')

  const [confirmOpen, setConfirmOpen] =
    useState(false)

  function openScanner() {
    setAddOpen(false)
    setScannerOpen(true)
  }

  async function handleBarcodeDetected(
    barcode: string,
  ) {
    setScannerOpen(false)
    setScanLookupLoading(true)
    setScannedBarcode(barcode)

    let product: ScannedProduct | null = null

    try {
      product =
        await lookupProductByBarcode(barcode)
    } catch {
      product = null
    }

    setConfirmName(product?.name ?? '')
    setConfirmCategory(
      product?.category ?? categoryOrder[0],
    )
    setConfirmQuantity('1')
    setConfirmUnit('piece')
    setScanImageUrl(product?.imageUrl ?? null)
    setScanLookupLoading(false)
    setConfirmOpen(true)
  }

  async function handleConfirmScan() {
    const name = confirmName.trim()

    if (!name) {
      return
    }

    const quantity = Number(confirmQuantity)

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setActionError(
        'Quantity must be at least 1.',
      )
      return
    }

    await insertItem(
      name,
      confirmCategory,
      quantity,
      confirmUnit,
    )

    setConfirmOpen(false)
    setScannedBarcode(null)
    setScanImageUrl(null)
  }

  async function insertItem(
    name: string,
    category: string,
    quantity: number,
    unit: RecipeUnit,
  ) {
    if (adding) {
      return
    }

    if (!userId) {
      setActionError(
        'Your session is still loading — please wait a moment and try again.',
      )
      return
    }

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setActionError(
        'Quantity must be at least 1.',
      )
      return
    }

    setActionError(null)
    setAdding(true)

    const supabase = createClient()

    if (tab === 'grocery') {
      const { data, error } = await supabase
        .from('grocery_list')
        .insert({
          user_id: userId,
          name,
          category,
          checked: false,
          quantity,
          unit,
        })
        .select()
        .single()

      setAdding(false)

      if (error) {
        console.error(
          'Failed to add grocery item:',
          error,
        )
        setActionError(
          error.message ||
          'Could not add this item.',
        )
        setAddOpen(false)
        return
      }

      if (data) {
        setGroceryList((list) => [
          ...list,
          data as GroceryItem,
        ])
      }
    } else {
      const { data, error } = await supabase
        .from('pantry_items')
        .insert({
          user_id: userId,
          name,
          category,
          quantity,
          unit,
        })
        .select()
        .single()

      setAdding(false)

      if (error) {
        console.error(
          'Failed to add pantry item:',
          error,
        )
        setActionError(
          error.message ||
          'Could not add this item.',
        )
        setAddOpen(false)
        return
      }

      if (data) {
        setPantry((current) => [
          ...current,
          data as PantryItem,
        ])
      }
    }

    showToast(`Added ${name}`)
  }

  function handleCatalogTap(ingredient: {
    name: string
    category: string
  }) {
    if (
      activeNames.has(
        ingredient.name.toLowerCase(),
      )
    ) {
      showToast(
        `${ingredient.name} is already there`,
      )
      return
    }

    setSelectedItem(ingredient)
    setQuantityInput('1')
    setSelectedUnit('piece')
    setAddOpen(false)
    setAmountOpen(true)
  }

  async function handleConfirmAmount() {
    if (!selectedItem) {
      return
    }

    const quantity = Number(quantityInput)

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setActionError(
        'Quantity must be at least 1.',
      )
      return
    }

    await insertItem(
      selectedItem.name,
      selectedItem.category,
      quantity,
      selectedUnit,
    )

    setAmountOpen(false)
    setSelectedItem(null)
    setQuantityInput('1')
    setSelectedUnit('piece')
  }

  async function handleRemoveFromGroceryList(
    item: GroceryItem,
  ) {
    setActionError(null)

    const supabase = createClient()

    const { error } = await supabase
      .from('grocery_list')
      .delete()
      .eq('id', item.id)

    if (error) {
      console.error(
        'Failed to remove grocery item:',
        error,
      )
      setActionError(
        error.message ||
        'Could not remove this item.',
      )
      return
    }

    setGroceryList((list) =>
      list.filter(
        (current) => current.id !== item.id,
      ),
    )
  }

  // Crossing out shows right away and saves in the background. Waiting for
  // the save first left a moment with the item on neither list, so the page jumped.
  const saves = useRef(new Map<string, Promise<string | null>>())

  function buy(
    item: Pick<PantryItem, 'name' | 'category' | 'quantity' | 'unit'>,
    from: Pick<BoughtItem, 'recipeId' | 'amount' | 'grocery'>,
  ) {
    if (!userId) return
    setActionError(null)

    const localId = `new-${saves.current.size}`
    setPantry((current) => [...current, { ...item, id: localId, expires_in_days: null }])
    setBought((current) => [...current, { ...from, pantryId: localId, name: item.name }])
    if (from.grocery) setGroceryList((list) => list.filter((other) => other.id !== from.grocery!.id))

    async function save() {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('pantry_items')
        .insert({ user_id: userId, name: item.name, category: item.category, quantity: item.quantity, unit: item.unit })
        .select()
        .single()

      if (error || !data) {
        console.error('Failed to mark item as bought:', error)
        setActionError(error?.message || 'Could not mark this item as bought.')
        setPantry((current) => current.filter((other) => other.id !== localId))
        setBought((current) => current.filter((other) => other.pantryId !== localId))
        if (from.grocery) setGroceryList((list) => [...list, from.grocery!])
        return null
      }

      setPantry((current) => current.map((other) => (other.id === localId ? (data as PantryItem) : other)))
      setBought((current) => current.map((other) => (other.pantryId === localId ? { ...other, savedId: data.id } : other)))
      if (from.grocery) {
        const { error: listError } = await supabase.from('grocery_list').delete().eq('id', from.grocery.id)
        if (listError) setActionError(listError.message || 'Could not update your list.')
      }
      return data.id as string
    }

    saves.current.set(localId, save())
  }

  function handleCheck(item: GroceryItem) {
    buy(
      {
        name: item.name,
        category: item.category,
        quantity: item.quantity && item.quantity > 0 ? item.quantity : 1,
        unit: item.unit ?? 'piece',
      },
      { recipeId: null, amount: amountInWords(item.quantity, item.unit), grocery: item },
    )
  }

  function handlePlannedItemBought(item: PlannedShoppingItem, mealPlanRecipeId: string) {
    buy(
      {
        name: item.name,
        category: item.category,
        quantity: roundAmount(fromBaseAmount(item.toBuyBase, item.displayUnit)),
        unit: item.displayUnit,
      },
      {
        recipeId: mealPlanRecipeId,
        amount: amountInWords(formatBaseAmount(item.toBuyBase, item.dimension, item.displayUnit)),
      },
    )
  }

  // Tapped by mistake: back on the list at once, then undo the save.
  async function handleUndoBought(item: BoughtItem) {
    const row = pantry.find((other) => other.id === item.pantryId)
    const saved = saves.current.get(item.pantryId)
    const drop = (id: string | null) => setPantry((current) => current.filter((other) => other.id !== id))

    setBought((current) => current.filter((other) => other.pantryId !== item.pantryId))
    if (item.grocery) setGroceryList((list) => [...list, item.grocery!])
    if (row) drop(row.id)
    else if (item.savedId) drop(item.savedId)

    const id = await saved
    if (!id) return
    drop(id)

    const supabase = createClient()
    const { error } = await supabase.from('pantry_items').delete().eq('id', id)
    const { error: listError } = item.grocery
      ? await supabase.from('grocery_list').insert({
        id: item.grocery.id,
        user_id: userId,
        name: item.grocery.name,
        category: item.grocery.category,
        checked: false,
        quantity: item.grocery.quantity,
        unit: item.grocery.unit,
      })
      : { error: null }
    if (error || listError) setActionError((error ?? listError)!.message || 'Could not put this item back.')
  }

  async function handleRemoveFromPantry(
    id: string,
  ) {
    setActionError(null)

    const supabase = createClient()

    const { error } = await supabase
      .from('pantry_items')
      .delete()
      .eq('id', id)

    if (error) {
      console.error(
        'Failed to remove pantry item:',
        error,
      )
      setActionError(
        error.message ||
        'Could not remove this item.',
      )
      return
    }

    setPantry((current) =>
      current.filter((item) => item.id !== id),
    )
  }

  function openServingsSheet(
    plannedRecipe: PlannedRecipe,
  ) {
    setSelectedMealPlanRecipe(plannedRecipe)
    setServingsSheetOpen(true)
  }

  async function updatePlannedServings(
    nextServings: number,
  ) {
    if (
      !selectedMealPlanRecipe ||
      savingServings
    ) {
      return
    }

    setSavingServings(true)
    setActionError(null)

    const supabase = createClient()

    const { error } = await supabase
      .from('meal_plan_recipes')
      .update({
        selected_servings: nextServings,
      })
      .eq('id', selectedMealPlanRecipe.id)

    setSavingServings(false)

    if (error) {
      console.error(
        'Failed to update servings:',
        error,
      )
      setActionError(
        error.message ||
        'Could not update servings.',
      )
      return
    }

    setMealPlan((current) =>
      current.map((plannedRecipe) =>
        plannedRecipe.id ===
          selectedMealPlanRecipe.id
          ? {
            ...plannedRecipe,
            selected_servings: nextServings,
          }
          : plannedRecipe,
      ),
    )

    setSelectedMealPlanRecipe((current) =>
      current
        ? {
          ...current,
          selected_servings: nextServings,
        }
        : null,
    )
  }


  async function removePlannedRecipe(
    plannedRecipe: PlannedRecipe,
  ) {
    setActionError(null)

    const supabase = createClient()

    const { error } = await supabase
      .from('meal_plan_recipes')
      .delete()
      .eq('id', plannedRecipe.id)

    if (error) {
      console.error(
        'Failed to remove planned recipe:',
        error,
      )
      setActionError(
        error.message ||
        'Could not remove this recipe from your plan.',
      )
      return
    }

    setMealPlan((current) =>
      current.filter(
        (item) => item.id !== plannedRecipe.id,
      ),
    )

    showToast(
      `Removed ${plannedRecipe.recipe.title} from plan`,
    )
  }


  function confirmDelete() {
    const target = deleteTarget

    if (!target) {
      return
    }

    setDeleteTarget(null)

    if (target.type === 'recipe') {
      void removePlannedRecipe(target.item)
      return
    }

    if (target.type === 'grocery') {
      animateThenRun(target.item.id, () => {
        void handleRemoveFromGroceryList(target.item)
      })
      return
    }

    animateThenRun(target.item.id, () => {
      void handleRemoveFromPantry(target.item.id)
    })
  }

  if (loading) {
    return <GroceriesLoading />
  }

  const empty = tab === 'grocery' ? !hasGroceryContent && bought.length === 0 : pantry.length === 0

  return (
    <div className="relative flex min-h-full flex-col pb-28">
      <GroceriesTabs tab={tab} onChange={setTab} />
      <GroceriesAlerts loadError={loadError} actionError={actionError} />

      {empty ? (
        <div className="fixed inset-x-0 top-0 mx-auto h-dvh max-w-lg [container-type:inline-size]">
          <EmptyPlate
            title={tab === 'grocery' ? 'All set' : 'Bare shelf'}
            description={tab === 'grocery' ? 'Nothing to buy for now.' : 'Add what you have at home.'}
            action={{ label: 'Add something', onClick: openAdd }}
          />
        </div>
      ) : (
        <>
          <div key={tab} className="pt-2">
            {tab === 'grocery' ? (
              <PlanPlates
                recipes={mealPlan}
                items={plannedShoppingItems}
                otherItems={groceryList}
                bought={bought}
                onPressRecipe={openServingsSheet}
                onBuyPlanned={handlePlannedItemBought}
                onBuyOther={handleCheck}
                onUndo={handleUndoBought}
                onDeleteOther={(item) => setDeleteTarget({ type: 'grocery', item })}
              />
            ) : (
              <PantryList
                items={pantrySorted.filter((item) => item !== useFirst)}
                useFirst={useFirst}
                dish={useFirstDish}
                removingIds={removingIds}
                onPress={(item) => setDeleteTarget({ type: 'pantry', item })}
                onOpenDish={setOpenRecipeId}
              />
            )}
          </div>

          {/* In thumb reach, over a soft fade so the list can pass under it. */}
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex h-[calc(8.5rem+env(safe-area-inset-bottom))] max-w-lg items-start justify-end bg-gradient-to-t from-background from-75% to-transparent px-6">
            <button type="button" onClick={openAdd} className="pointer-events-auto mt-4 flex h-11 items-center gap-1.5 text-[15px] text-foreground">
              Add something
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </div>
        </>
      )}

      {/* Its own page on top, so going back finds the list where you left it. */}
      <BottomSheet open={Boolean(openRecipeId)} onClose={() => setOpenRecipeId(null)} page>
        {openRecipeId && userId && (
          <RecipeSheetContent recipeId={openRecipeId} viewerId={userId} onBack={() => setOpenRecipeId(null)} />
        )}
      </BottomSheet>

      <AddItemSheet
        open={addOpen}
        placeholder={tab === 'grocery' ? 'What do you need?' : 'What do you have?'}
        activeNames={activeNames}
        onClose={() => setAddOpen(false)}
        onOpenScanner={openScanner}
        onIngredientPress={handleCatalogTap}
      />

      <AmountSheet
        open={amountOpen}
        item={selectedItem}
        quantity={quantityInput}
        unit={selectedUnit}
        adding={adding}
        onClose={() => {
          setAmountOpen(false)
          setSelectedItem(null)
        }}
        onQuantityChange={setQuantityInput}
        onUnitChange={setSelectedUnit}
        onConfirm={handleConfirmAmount}
      />

      {scannerOpen && (
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          onClose={() =>
            setScannerOpen(false)
          }
        />
      )}

      {scanLookupLoading && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-black/60 backdrop-blur-sm">
          <span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />

          <p className="text-sm text-white">
            Looking up that barcode...
          </p>
        </div>
      )}

      <BarcodeConfirmSheet
        open={confirmOpen}
        name={confirmName}
        category={confirmCategory}
        categories={categoryOrder}
        quantity={confirmQuantity}
        unit={confirmUnit}
        barcode={scannedBarcode}
        imageUrl={scanImageUrl}
        adding={adding}
        destination={tab}
        onClose={() => setConfirmOpen(false)}
        onNameChange={setConfirmName}
        onCategoryChange={setConfirmCategory}
        onQuantityChange={setConfirmQuantity}
        onUnitChange={setConfirmUnit}
        onConfirm={handleConfirmScan}
      />

      <DeleteConfirmationSheet
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />

      <ServingsSheet
        open={servingsSheetOpen}
        recipe={selectedMealPlanRecipe}
        onClose={() => {
          setServingsSheetOpen(false)
          setSelectedMealPlanRecipe(null)
        }}
        onChange={updatePlannedServings}
        onOpenRecipe={(planned) => {
          setServingsSheetOpen(false)
          setOpenRecipeId(planned.recipe_id)
        }}
        onRemove={(planned) => {
          setServingsSheetOpen(false)
          void removePlannedRecipe(planned)
        }}
      />
    </div>
  )
}
