// A list shared with her partner, kept in memory so every screen showing it agrees.
import { currentPregnancyId } from './carePlan'
import { confirmed, requireAccount, tryChange } from './saving'
import { supabase } from './supabase'

type Table = 'checklist_items' | 'baby_options' | 'baby_budgets'
export type ChecklistStore<Item> = ReturnType<typeof checklistStore<Item>>

export function checklistStore<Item>({ table, match = {}, columns, merge }: { table: Table; match?: { list?: string }; columns: string; merge: (rows: any[]) => Item[] }) {
  let seen: { pregnancyId: string | null; items: Item[] } | null = null
  let saving = 0
  let changes = 0
  const listeners = new Set<() => void>()

  const lastSeen = () => seen?.items ?? null
  function show(next: typeof seen) {
    seen = next
    listeners.forEach(tell => tell())
  }
  const apply = (edit: (now: Item[]) => Item[]) => { if (seen) show({ ...seen, items: edit(seen.items) }) }

  /** Throws only when there is nothing loaded earlier to show instead. */
  async function load(): Promise<Item[]> {
    const before = changes
    const pregnancyId = await currentPregnancyId()
    let items = merge([])
    if (pregnancyId) {
      const { data, error } = await supabase.from(table).select(columns).match({ pregnancy_id: pregnancyId, ...match })
      if (error) {
        if (seen?.pregnancyId === pregnancyId) return seen.items
        throw error
      }
      items = merge(data)
    }
    // An answer from before a tap would undo that tap on screen.
    if (seen?.pregnancyId === pregnancyId && (saving || before !== changes)) return seen.items
    show({ pregnancyId, items })
    return items
  }

  return {
    table,
    lastSeen,
    load,
    clear: () => show(null),
    subscribe: (tell: () => void) => {
      listeners.add(tell)
      return () => { listeners.delete(tell) }
    },

    /** Shows the change at once, and takes it back if the server refuses it. */
    async change(next: (now: Item[]) => Item[], undo: (now: Item[]) => Item[], save: Promise<void>) {
      saving++
      changes++
      apply(next)
      const saved = await tryChange(save.then(() => true))
      saving--
      if (!saved) apply(undo)
      if (!saving) load().catch(() => {})
      return saved
    },

    /** Saves only the fields it's given, and leaves the rest as the other phone has it. */
    async save(change: Partial<Item>) {
      const pregnancyId = await currentPregnancyId()
      if (!pregnancyId) return requireAccount()
      await confirmed(supabase.from(table).upsert({ pregnancy_id: pregnancyId, ...match, ...change }))
    },

    async remove(id: string) {
      const pregnancyId = await currentPregnancyId()
      if (!pregnancyId) return requireAccount()
      await confirmed(supabase.from(table).delete().match({ pregnancy_id: pregnancyId, ...match }).eq('id', id))
    },
  }
}

export function ownItemId(): string {
  return `own-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}
