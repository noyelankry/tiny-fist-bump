import { cheapest, formatMoney, linkOf, moved, parsePrice, pickOf, ranked, summarize, type BabyOption } from '../lib/babyBudget'
import { babyItems, type BabyItem } from '../lib/babyItems'

const option = (id: string, item_id: string, price: number | null): BabyOption => ({ id, item_id, name: id, price, shop: null, buy_when: null, note: null })
const list = (changes: Record<string, Partial<BabyItem>>) => babyItems([]).map(i => ({ ...i, ...changes[i.id] }))

test('reads prices the way people write them', () => {
  expect(['1,299', '₪ 1,299.90', '12,50', '0', '1,234,567', '', ' '].map(parsePrice)).toEqual([1299, 1299.9, 12.5, 0, 1234567, null, null])
  expect(['abc', '1.2.3', '-5', '.', '99999999'].map(parsePrice)).toEqual([undefined, undefined, undefined, undefined, undefined])
})

test('writes prices for each language', () => {
  expect([formatMoney(1299, 'ILS', true), formatMoney(1299.9, 'ILS', false), formatMoney(50, 'USD', false), formatMoney(1234567, 'EUR', false)]).toEqual(['\u200f1,299\u00a0₪', '₪1,299.90', '$50', '€1,234,567'])
})

test('adds up what was picked, and only ranges what was not', () => {
  const options = [option('a', 'crib', 900), option('b', 'crib', 700), option('c', 'stroller', 2000), option('d', 'stroller', 3500), option('e', 'carSeat', 800.1), option('f', 'monitor', 300.2), option('g', 'pump', 500), option('h', 'sheets', null)]
  const sum = summarize(list({ crib: { chosen: 'a' }, carSeat: { status: 'ordered' }, monitor: { chosen: 'f' }, pump: { chosen: 'g', status: 'borrowed' } }), options)
  expect(sum).toMatchObject({ total: 2000.3, bought: 800.1, toBuy: 1200.2, niceToBuy: 300.2, low: 2000, high: 3500, byCategory: [{ category: 'sleep', total: 900 }, { category: 'room', total: 300.2 }, { category: 'out', total: 800.1 }] })
  expect(sum.lines.filter(l => !l.bought).map(l => l.item.id)).toEqual(['crib', 'monitor'])
  expect(sum.undecided.map(u => [u.item.id, u.count])).toEqual([['stroller', 2]])
  expect(sum.mustsWithoutPrice).toBe(13)
})

test('gifts, things not needed and a deleted pick cost nothing', () => {
  const options = [option('a', 'crib', 900), option('b', 'stroller', 50)]
  expect(summarize(list({ crib: { chosen: 'a', status: 'gift' }, stroller: { chosen: 'b', status: 'hidden' } }), options).total).toBe(0)
  expect(pickOf(list({ crib: { chosen: 'gone' } })[0], options)).toBeNull()
  expect(pickOf(list({ crib: { status: 'have' } })[0], options)?.id).toBe('a')
})

test('products keep their order of preference, and new ones come last', () => {
  const options = [option('a', 'crib', 1), option('b', 'crib', 2), option('x', 'stroller', 2), option('c', 'crib', 3), option('d', 'crib', 4)]
  const crib = (ranking: string[]) => ranked(list({ crib: { ranking } })[0], options)
  expect(crib([]).map(o => o.id)).toEqual(['a', 'b', 'c', 'd'])
  expect(crib(['gone', 'c', 'a']).map(o => o.id)).toEqual(['c', 'a', 'b', 'd'])
  expect([moved(crib([]), 'c', -1), moved(crib([]), 'a', 1), moved(crib([]), 'a', -1), moved(crib([]), 'd', 1)].map(ids => ids.join(''))).toEqual(['acbd', 'bacd', 'abcd', 'abcd'])
})

test('the lowest price is marked only when there is one to compare', () => {
  expect(cheapest([option('a', 'x', 5), option('b', 'x', 4), option('c', 'x', null)])).toBe('b')
  expect([cheapest([option('a', 'x', 5)]), cheapest([option('a', 'x', 5), option('b', 'x', 5)])]).toEqual([null, null])
})

test('a link is recognised and shortened, a shop name is left alone', () => {
  expect(linkOf('https://www.shop.co.il/p/12?x=1')).toEqual({ url: 'https://www.shop.co.il/p/12?x=1', name: 'shop.co.il' })
  expect(linkOf('shop.com/crib')).toEqual({ url: 'https://shop.com/crib', name: 'shop.com' })
  expect([linkOf('שילב'), linkOf('Baby Store, Haifa'), linkOf('javascript:alert(1)'), linkOf(null)]).toEqual([null, null, null, null])
})
