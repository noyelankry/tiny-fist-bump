// Everything the baby list screens show, loaded together.
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney, summarize } from './babyBudget'
import { WAYS, type BabyItem, type SuggestedId, type Way } from './babyItems'
import { babyStore, budgetStore, likelyCurrency, optionStore } from './babyList'
import { useChecklist, useWho } from './useChecklist'

export function useBabyList() {
  const { t, i18n } = useTranslation('babyList')
  const hebrew = i18n.language === 'he'
  const list = useChecklist(babyStore)
  const products = useChecklist(optionStore)
  const budgets = useChecklist(budgetStore)
  const { isPartner, partnerName } = useWho()
  const loaded = list.items && products.items && budgets.items ? { items: list.items, options: products.items, budget: budgets.items[0] ?? null } : null
  const sum = useMemo(() => (list.items && products.items ? summarize(list.items, products.items) : null), [list.items, products.items])
  const currency = loaded?.budget?.currency ?? likelyCurrency(hebrew)

  const isWay = (status: BabyItem['status']): status is Way => (WAYS as readonly string[]).includes(status)
  function wayLabel(way: Way): string {
    if (way === 'owner') return t(isPartner ? 'way.ownerOther' : 'way.owner')
    if (way === 'partner') return isPartner ? t('way.partner') : partnerName ? t('way.partnerOther', { name: partnerName }) : t('way.partnerNoName')
    return t(`way.${way}`)
  }

  return {
    loaded, sum, currency, isPartner, partnerName, wayLabel,
    failed: list.failed || products.failed || budgets.failed,
    retry: () => { list.retry(); products.retry(); budgets.retry() },
    money: (amount: number) => formatMoney(amount, currency, hebrew),
    nameOf: (item: BabyItem) => item.title ?? t(`items.${item.id as SuggestedId}`),
    whyOf: (item: BabyItem) => (item.title === null ? t(`why.${item.id as SuggestedId}`) : ''),
    moreOf: (item: BabyItem) => (item.title === null && i18n.exists(`babyList:more.${item.id}`) ? String(t(`more.${item.id}` as any)) : ''),
    lookOf: (item: BabyItem) => (item.title === null && i18n.exists(`babyList:look.${item.id}`) ? String(t(`look.${item.id}` as any)).split('\n') : []),
    statusOf: (item: BabyItem) => (item.status === 'have' ? t('haveIt') : isWay(item.status) ? wayLabel(item.status) : ''),
  }
}
