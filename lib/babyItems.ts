// What the baby shopping list suggests, merged with what they changed. No device or network access.
export const SUGGESTED = {
  must: {
    sleep: ['crib', 'sheets', 'sleepSack'],
    out: ['carSeat', 'stroller'],
    clothes: ['bodysuits', 'sleepsuits', 'layers', 'hatSocks'],
    diapers: ['diapers', 'wipes', 'cream', 'cloths', 'changingMat'],
    care: ['soap', 'thermometer'],
  },
  nice: {
    room: ['drawers', 'changingTable', 'chair', 'nightLight', 'curtains', 'laundryBasket', 'monitor', 'whiteNoise'],
    clothes: ['pants', 'goingOut'],
    feeding: ['bottles', 'pump', 'nursingPillow', 'sterilizer'],
    out: ['carrier', 'diaperBag'],
    diapers: ['diaperBin'],
    care: ['bathTub', 'babyTowels', 'nailFile'],
    play: ['bouncer', 'playMat', 'mobile'],
  },
  later: {
    feeding: ['highChair', 'bibs', 'cup'],
    out: ['nextCarSeat', 'lightStroller'],
    clothes: ['nextSizes'],
    play: ['teethers', 'toys'],
    home: ['gates', 'locks'],
  },
} as const

export type Priority = keyof typeof SUGGESTED
type Ids<T> = T extends readonly (infer Id)[] ? Id : T extends object ? { [K in keyof T]: Ids<T[K]> }[keyof T] : never
export type SuggestedId = Ids<typeof SUGGESTED>
export const PRIORITIES = Object.keys(SUGGESTED) as Priority[]
/** `own` is what they added themselves. */
export const CATEGORIES = ['sleep', 'room', 'out', 'clothes', 'diapers', 'feeding', 'care', 'play', 'home', 'own'] as const
export type Category = (typeof CATEGORIES)[number]

/** How they're getting it. `owner` and `partner` are who said "I'm on it". */
export const WAYS = ['owner', 'partner', 'ordered', 'borrowed', 'gift'] as const
export type Way = (typeof WAYS)[number]
/** `hidden` is a suggestion they said isn't needed. */
export type BabyStatus = 'todo' | 'have' | Way | 'hidden'
export type BabyItem = { id: string; section: Category; title: string | null; status: BabyStatus; priority: Priority; note: string | null; chosen: string | null; ranking: string[] }

type Row = { id: string; section: string; title: string | null; status: BabyStatus; priority: Priority | null; note: string | null; chosen: string | null; ranking: string[] | null }

const SUGGESTIONS = PRIORITIES.flatMap(priority =>
  Object.entries(SUGGESTED[priority]).flatMap(([section, ids]) => ids.map((id: SuggestedId) => ({ id, section: section as Category, priority }))))

/** Suggestions first, in order, then their own, oldest first. */
export function babyItems(saved: Row[]): BabyItem[] {
  const rows = new Map(saved.map(row => [row.id, row]))
  const own = saved.filter(row => row.title !== null).sort((a, b) => a.id.localeCompare(b.id))
  return [
    ...SUGGESTIONS.map(item => {
      const row = rows.get(item.id)
      return { ...item, title: null, status: row?.status ?? 'todo' as const, priority: row?.priority ?? item.priority, note: row?.note ?? null, chosen: row?.chosen ?? null, ranking: row?.ranking ?? [] }
    }),
    ...own.map(row => ({ id: row.id, section: 'own' as const, title: row.title, status: row.status, priority: row.priority ?? 'must' as const, note: row.note, chosen: row.chosen, ranking: row.ranking ?? [] })),
  ]
}

/** Nobody has to think about it any more: it's here, ordered, or someone else is giving or lending it. */
export function isSorted(item: BabyItem): boolean {
  return item.status === 'have' || item.status === 'ordered' || item.status === 'borrowed' || item.status === 'gift'
}

export function countSorted(items: BabyItem[]): { done: number; total: number } {
  const needed = items.filter(item => item.status !== 'hidden')
  return { done: needed.filter(isSorted).length, total: needed.length }
}
