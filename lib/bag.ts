// The hospital bag, shared with her partner.
import { bagItems, type BagItem, type BagSection } from './bagItems'
import { checklistStore, ownItemId } from './checklist'

export const bagStore = checklistStore<BagItem>({ table: 'checklist_items', match: { list: 'bag' }, columns: 'id,section,title,status', merge: bagItems })
export const loadBag = bagStore.load
export const clearBag = bagStore.clear

export function newBagItem(section: BagSection, title: string): BagItem {
  return { id: ownItemId(), section, title, status: 'todo' }
}
