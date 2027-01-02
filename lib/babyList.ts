// The baby shopping list, shared with her partner: the items, the products they're considering, and the budget.
import type { BabyOption, Budget, Currency } from './babyBudget'
import { babyItems, type BabyItem, type Priority } from './babyItems'
import { checklistStore, ownItemId } from './checklist'

export const babyStore = checklistStore<BabyItem>({ table: 'checklist_items', match: { list: 'baby' }, columns: 'id,section,title,status,priority,note,chosen,ranking', merge: babyItems })
export const optionStore = checklistStore<BabyOption>({
  table: 'baby_options',
  columns: 'id,item_id,name,price,shop,buy_when,note',
  merge: (rows: BabyOption[]) => [...rows].sort((a, b) => a.id.localeCompare(b.id)),
})
export const budgetStore = checklistStore<Budget>({ table: 'baby_budgets', columns: 'amount,currency', merge: rows => rows })

export function newBabyItem(priority: Priority, title: string): BabyItem {
  return { id: ownItemId(), section: 'own', title, status: 'todo', priority, note: null, chosen: null, ranking: [] }
}

/** Saves only what changed, so a note and a tick from two phones don't undo each other. */
export function updateItem(item: BabyItem, fields: Partial<BabyItem>) {
  return babyStore.change(...edit(item, fields), babyStore.save({ id: item.id, section: item.section, ...fields }))
}

export function updateOption(option: BabyOption, fields: Partial<BabyOption>) {
  return optionStore.change(...edit(option, fields), optionStore.save({ id: option.id, item_id: option.item_id, name: option.name, ...fields }))
}

export function addOption(option: BabyOption) {
  return optionStore.change(now => [...now, option], now => now.filter(o => o.id !== option.id), optionStore.save(option))
}

export function removeOption(option: BabyOption) {
  return optionStore.change(now => now.filter(o => o.id !== option.id), now => [...now, option], optionStore.remove(option.id))
}

export function saveBudget(budget: Budget) {
  const before = budgetStore.lastSeen() ?? []
  return budgetStore.change(() => [budget], () => before, budgetStore.save(budget))
}

function edit<Item extends { id: string }>(item: Item, fields: Partial<Item>) {
  const before = Object.fromEntries(Object.keys(fields).map(key => [key, item[key as keyof Item]]))
  const put = (values: object) => (now: Item[]) => now.map(i => (i.id === item.id ? { ...i, ...values } : i))
  return [put(fields), put(before)] as const
}

/** A first guess, until one is saved with the first price. */
export function likelyCurrency(hebrew: boolean): Currency {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  if (hebrew || /Jerusalem|Tel_Aviv/.test(zone)) return 'ILS'
  return zone === 'Europe/London' ? 'GBP' : zone.startsWith('Europe/') ? 'EUR' : 'USD'
}
