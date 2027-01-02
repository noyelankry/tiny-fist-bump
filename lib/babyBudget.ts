// Products they're considering for the baby list, and what it all adds up to. No device or network access.
import { CATEGORIES, type BabyItem, type Category } from './babyItems'

export const WHENS = ['now', 'sale', 'before', 'after'] as const
export type When = (typeof WHENS)[number]
export type BabyOption = {
  id: string; item_id: string; name: string; price: number | null; shop: string | null; buy_when: When | null; note: string | null
}

export const CURRENCIES = { ILS: '₪', USD: '$', EUR: '€', GBP: '£' } as const
export type Currency = keyof typeof CURRENCIES
export type Budget = { amount: number | null; currency: Currency }

const MOST = 9_999_999

/** Null when nothing is written, undefined when it isn't a price. */
export function parsePrice(text: string): number | null | undefined {
  const plain = text.replace(/[\s₪$€£\u200e\u200f]/g, '')
  if (!plain) return null
  // "1,299" is a thousand, "12,50" is twelve and a half.
  const number = plain.replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')
  const price = Math.round(Number(number) * 100) / 100
  return /^\d*\.?\d*$/.test(number) && /\d/.test(number) && price <= MOST ? price : undefined
}

export function formatMoney(amount: number, currency: Currency, hebrew: boolean): string {
  const [whole, cents] = (Number.isInteger(amount) ? String(amount) : amount.toFixed(2)).split('.')
  const number = whole.replace(/\B(?=(\d{3})+$)/g, ',') + (cents ? `.${cents}` : '')
  // The mark keeps the sign on the same side alone and in a sentence, and the space never breaks.
  return hebrew ? `\u200f${number}\u00a0${CURRENCIES[currency]}` : `${CURRENCIES[currency]}${number}`
}

const isBought = (item: BabyItem) => item.status === 'have' || item.status === 'ordered'

/** The item's products, first choice first. Ones added since they last ordered them come after, oldest first. */
export function ranked(item: BabyItem, options: BabyOption[]): BabyOption[] {
  const place = (o: BabyOption) => (item.ranking.includes(o.id) ? item.ranking.indexOf(o.id) : Infinity)
  return options.filter(o => o.item_id === item.id).sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)))
}

/** The new order with one product moved a place up (-1) or down (1). */
export function moved(order: BabyOption[], id: string, by: -1 | 1): string[] {
  const ids = order.map(o => o.id)
  const from = ids.indexOf(id)
  const to = from + by
  if (from < 0 || to < 0 || to >= ids.length) return ids
  ;[ids[from], ids[to]] = [ids[to], ids[from]]
  return ids
}

/** The one they picked. Once it's bought, the only product written down must be it. */
export function pickOf(item: BabyItem, options: BabyOption[]): BabyOption | null {
  const own = options.filter(o => o.item_id === item.id)
  return own.find(o => o.id === item.chosen) ?? (isBought(item) && own.length === 1 ? own[0] : null)
}

export type Undecided = { item: BabyItem; low: number; high: number; count: number }
export type Summary = {
  total: number; bought: number; toBuy: number
  byCategory: { category: Category; total: number }[]
  niceToBuy: number
  /** Everything in the total, bought or not. */
  lines: { item: BabyItem; option: BabyOption; bought: boolean }[]
  undecided: Undecided[]; low: number; high: number
  /** Must-haves that will cost something nobody has written down yet. */
  mustsWithoutPrice: number
}

/** Gifts, loans and things they don't need cost nothing. */
export function summarize(items: BabyItem[], options: BabyOption[]): Summary {
  const sum: Summary = { total: 0, bought: 0, toBuy: 0, byCategory: [], niceToBuy: 0, lines: [], undecided: [], low: 0, high: 0, mustsWithoutPrice: 0 }
  for (const item of items) {
    if (item.status === 'hidden' || item.status === 'borrowed' || item.status === 'gift') continue
    const pick = pickOf(item, options)
    const prices = options.flatMap(o => (o.item_id === item.id && o.price !== null ? [o.price] : []))
    if (pick && pick.price !== null) {
      sum.total += pick.price
      sum.lines.push({ item, option: pick, bought: isBought(item) })
      if (isBought(item)) sum.bought += pick.price
      else {
        sum.toBuy += pick.price
        if (item.priority === 'nice') sum.niceToBuy += pick.price
      }
    } else if (!pick && !isBought(item) && prices.length) {
      const low = Math.min(...prices), high = Math.max(...prices)
      sum.undecided.push({ item, low, high, count: prices.length })
      sum.low += low
      sum.high += high
    } else if (!isBought(item) && item.priority === 'must') sum.mustsWithoutPrice++
  }
  // Adding cents one by one drifts.
  for (const key of ['total', 'bought', 'toBuy', 'niceToBuy', 'low', 'high'] as const) sum[key] = Math.round(sum[key] * 100) / 100
  sum.byCategory = CATEGORIES.flatMap(category => {
    const total = sum.lines.reduce((all, l) => (l.item.section === category ? all + l.option.price! : all), 0)
    return total > 0 ? [{ category, total: Math.round(total * 100) / 100 }] : []
  })
  return sum
}

/** The cheapest, when there's something to compare it with. */
export function cheapest(options: BabyOption[]): string | null {
  const priced = options.filter(o => o.price !== null).sort((a, b) => a.price! - b.price!)
  return priced.length > 1 && priced[0].price! < priced[1].price! ? priced[0].id : null
}

/** The address to open, and a short name for it, if what they wrote under "Where" is a link. */
export function linkOf(shop: string | null): { url: string; name: string } | null {
  const host = shop?.match(/^(?:https?:\/\/)?((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#:]\S*)?$/i)?.[1]
  if (!shop || !host) return null
  return { url: /^https?:/i.test(shop) ? shop : `https://${shop}`, name: host.replace(/^www\./i, '') }
}
