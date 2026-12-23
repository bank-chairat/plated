'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import BottomSheet from '@/components/bottom-sheet'
import { FACTS } from '@/components/recipe-parts'
import { createClient } from '@/lib/supabase/client'

type Dish = { id: string; title: string; image: string; plate_image?: string | null }
type Cook = { id: string; note: string | null; created_at: string; dish: Dish }

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth()

/** Every day you cooked shows what was on the plate. */
export default function CookingCalendar({ userId, refreshKey, onOpenRecipe }: { userId: string; /** Changes when something new may have been cooked. */ refreshKey?: string; onOpenRecipe: (id: string) => void }) {
  const [cooks, setCooks] = useState<Cook[] | null>(null)
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const opened = useRef(false)
  const [openDay, setOpenDay] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const supabase = createClient()
      // Meals cooked together count too, once the invite was accepted.
      const { data: shared } = await supabase.from('cook_co_owners').select('cook_id').eq('user_id', userId).eq('status', 'accepted')
      const sharedIds = (shared ?? []).map((row) => row.cook_id)
      const { data: rows, error } = await supabase
        .from('recipe_cooks')
        .select('id, recipe_id, note, created_at')
        .or(sharedIds.length > 0 ? `user_id.eq.${userId},id.in.(${sharedIds.join(',')})` : `user_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(500)
      if (error) console.error('Failed to load cooking calendar:', error)

      const ids = [...new Set((rows ?? []).map((row) => row.recipe_id))]
      const { data: recipes } = ids.length > 0 ? await supabase.from('recipes').select('*').in('id', ids) : { data: [] }
      const byId = new Map(((recipes ?? []) as Dish[]).map((dish) => [dish.id, dish]))
      if (cancelled) return
      const found = (rows ?? []).flatMap((row) => {
        const dish = byId.get(row.recipe_id)
        return dish ? [{ id: row.id, note: row.note, created_at: row.created_at, dish }] : []
      })
      setCooks(found)
      // Early in a month there's nothing yet, so open on the last one with something in it.
      if (found[0] && !opened.current) setMonth(monthKey(new Date(found[0].created_at)))
      opened.current = true
    }
    void load()
    return () => { cancelled = true }
  }, [userId, refreshKey])

  const byDay = useMemo(() => {
    const days = new Map<number, Cook[]>()
    for (const cook of cooks ?? []) {
      const date = new Date(cook.created_at)
      if (monthKey(date) !== month) continue
      days.set(date.getDate(), [...(days.get(date.getDate()) ?? []), cook])
    }
    return days
  }, [cooks, month])

  const year = Math.floor(month / 12)
  const first = new Date(year, month % 12, 1)
  const today = new Date()
  const thisMonth = monthKey(today)
  const oldest = cooks?.length ? monthKey(new Date(cooks[cooks.length - 1].created_at)) : thisMonth
  const monthName = first.toLocaleDateString('en-US', { month: 'long' })
  const count = [...byDay.values()].reduce((sum, list) => sum + list.length, 0)
  const days = new Date(year, month % 12 + 1, 0).getDate()
  const openedCooks = openDay === null ? [] : byDay.get(openDay) ?? []

  if (!cooks) return <div className="aspect-square animate-pulse rounded-[2rem] bg-secondary" />

  function press(day: number) {
    const list = byDay.get(day)
    if (!list) return
    if (list.length === 1 && !list[0].note) onOpenRecipe(list[0].dish.id)
    else setOpenDay(day)
  }

  const arrow = 'flex size-11 items-center justify-center text-foreground disabled:opacity-25'
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-light leading-tight tracking-tight text-foreground">
          {NUMBERS[count] ?? count} {count === 1 ? 'dish' : 'dishes'} in {monthName}
        </h2>
        <div className="-mr-3 flex shrink-0">
          <button type="button" aria-label="Month before" disabled={month <= oldest} onClick={() => setMonth(month - 1)} className={arrow}><ArrowLeft size={18} strokeWidth={1.5} /></button>
          <button type="button" aria-label="Month after" disabled={month >= thisMonth} onClick={() => setMonth(month + 1)} className={arrow}><ArrowRight size={18} strokeWidth={1.5} /></button>
        </div>
      </div>

      <div className="-mx-1.5 mt-2 grid grid-cols-7 gap-1">
        {WEEK.map((letter, i) => <span key={i} className={`py-1 text-center text-[13px] font-light text-muted-foreground`}>{letter}</span>)}
        {Array.from({ length: first.getDay() }, (_, i) => <span key={`before-${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const day = i + 1
          const list = byDay.get(day)
          const isToday = month === thisMonth && day === today.getDate()
          if (!list) {
            return (
              <span key={day} className={`flex aspect-square items-center justify-center text-[15px] font-light ${isToday ? 'text-foreground' : 'text-muted-foreground/60'}`}>
                <span className={isToday ? 'border-b border-foreground' : ''}>{day}</span>
              </span>
            )
          }
          const { dish } = list[0]
          return (
            <button
              key={day}
              type="button"
              onClick={() => press(day)}
              aria-label={`${monthName} ${day}, ${list.map((cook) => cook.dish.title).join(' and ')}`}
              className="relative aspect-square"
            >
              {/* A second dish that day peeks out from behind. */}
              {list[1] && <Plate dish={list[1].dish} className="absolute inset-0 translate-x-[14%] scale-90" />}
              <Plate dish={dish} className={`absolute inset-0 ${list[1] ? '-translate-x-[6%] scale-90 ring-2 ring-background' : ''}`} />
            </button>
          )
        })}
      </div>

      <BottomSheet open={openDay !== null} onClose={() => setOpenDay(null)} minHeightVh={0}>
        <div className="px-2 pb-4">
          {openedCooks[0] && (
            <p className={FACTS}>{new Date(openedCooks[0].created_at).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          )}
          {openedCooks.map((cook) => (
            <button key={cook.id} type="button" onClick={() => { setOpenDay(null); onOpenRecipe(cook.dish.id) }} className="mt-4 flex w-full items-center gap-5 text-left">
              <Plate dish={cook.dish} className="relative size-24 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-2xl font-light leading-tight tracking-tight text-foreground text-balance">{cook.dish.title}</span>
                {cook.note && <span className={`mt-1.5 block leading-snug ${FACTS}`}>{cook.note}</span>}
              </span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </div>
  )
}

function Plate({ dish, className }: { dish: Dish; className: string }) {
  return (
    <span className={`block overflow-hidden bg-secondary ${dish.plate_image ? 'rounded-full' : 'rounded-[30%]'} ${className}`}>
      <Image src={dish.plate_image || dish.image} alt="" fill className="object-cover" />
    </span>
  )
}
