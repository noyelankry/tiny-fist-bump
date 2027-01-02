import { babyItems, CATEGORIES, countSorted, PRIORITIES, SUGGESTED } from '../lib/babyItems'
import en from '../lib/i18n/locales/en/babyList.json'
import he from '../lib/i18n/locales/he/babyList.json'

const all = PRIORITIES.flatMap(p => Object.values(SUGGESTED[p]).flat()) as string[]
const row = (id: string, fields = {}) => ({ id, section: 'own', title: null, status: 'todo' as const, priority: null, note: null, chosen: null, ranking: null, ...fields })

test('every suggestion has a unique id, a name and a reason, in both languages', () => {
  expect(new Set(all).size).toBe(all.length)
  for (const texts of [en, he]) {
    expect(Object.keys(texts.items).sort()).toEqual([...all].sort())
    expect(Object.keys(texts.why).sort()).toEqual([...all].sort())
    expect(Object.keys({ ...texts.more, ...texts.look }).filter(id => !all.includes(id))).toEqual([])
    expect(Object.keys(texts.category)).toEqual([...CATEGORIES])
  }
  const points = (texts: { look: object }) => Object.entries(texts.look).map(([id, look]) => [id, look.split('\n').length])
  expect(points(he)).toEqual(points(en))
})

test('starts with the suggestions, and keeps their changes and additions', () => {
  expect(babyItems([]).map(i => i.id)).toEqual(all)
  const items = babyItems([
    row('bottles', { priority: 'must', status: 'gift', note: 'From Dana' }),
    row('crib', { status: 'have' }),
    row('retired', { status: 'have' }),
    row('own-2', { title: 'Teddy', priority: 'nice' }),
    row('own-1', { title: 'Book' }),
  ])
  expect(items).toHaveLength(all.length + 2)
  expect(items.find(i => i.id === 'bottles')).toEqual({ id: 'bottles', section: 'feeding', title: null, status: 'gift', priority: 'must', note: 'From Dana', chosen: null, ranking: [] })
  expect(items.find(i => i.id === 'crib')).toMatchObject({ status: 'have', priority: 'must', section: 'sleep' })
  expect(items.slice(-2).map(i => [i.title, i.section, i.priority])).toEqual([['Book', 'own', 'must'], ['Teddy', 'own', 'nice']])
})

test('someone being on it is not sorted yet, and unneeded things are not counted', () => {
  const statuses = ['todo', 'owner', 'partner', 'have', 'ordered', 'borrowed', 'gift', 'hidden'] as const
  expect(countSorted(babyItems(statuses.map((status, n) => row(`own-${n}`, { title: 'x', status }))).filter(i => i.section === 'own'))).toEqual({ done: 4, total: 7 })
})
