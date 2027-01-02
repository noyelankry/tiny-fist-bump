import { useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { BabyArt, SleepingBaby } from '../components/babyArt'
import { BudgetBar } from '../components/BudgetBar'
import { LoadFailed } from '../components/LoadFailed'
import { CATEGORY_LOOK } from '../components/categoryLook'
import { PenIcon } from '../components/PenIcon'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { pickOf, ranked } from '../lib/babyBudget'
import { CATEGORIES, countSorted, PRIORITIES, type BabyItem, type Category, type Priority } from '../lib/babyItems'
import { babyStore, newBabyItem, updateItem } from '../lib/babyList'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useBabyList } from '../lib/useBabyList'
import { useSettling } from '../lib/useChecklist'

const TINT: Record<Priority, string> = { must: colors.peach, nice: colors.lavender, later: colors.cream }
const SKIP = ['bumpers', 'bedding', 'positioners', 'walkers'] as const

export default function BabyListScreen() {
  const router = useRouter()
  const { t } = useTranslation('babyList')
  const { t: tCommon } = useTranslation('common')
  const { isRTL } = useLanguage()
  const { back, forward } = useDirectionalIcon()
  const { loaded, sum, failed, retry, money, nameOf, whyOf, statusOf } = useBabyList()
  const { glide } = useSettling()
  const [chosen, setChosen] = useState<Priority>('must')
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [unfolded, setUnfolded] = useState<'hidden' | 'skip' | null>(null)
  // Only what they opened or closed themselves.
  const [turned, setTurned] = useState<Record<string, boolean>>({})

  function toggle(item: BabyItem) {
    updateItem(item, { status: item.status === 'have' ? 'todo' : 'have' })
  }

  function choose(priority: Priority) {
    setChosen(priority)
    setAdding(false)
    setUnfolded(null)
  }

  function add() {
    const title = text.trim()
    if (!title) return setAdding(false)
    const item = newBabyItem(chosen, title)
    setText('')
    babyStore.change(now => [...now, item], now => now.filter(i => i.id !== item.id), babyStore.save(item))
      .then(saved => { if (!saved) setText(typed => typed || title) })
  }

  const openItem = (item: BabyItem) => router.push({ pathname: '/baby-item', params: { id: item.id } })
  const fold = (part: 'hidden' | 'skip') => { glide(); setUnfolded(now => (now === part ? null : part)) }

  const here = (loaded?.items ?? []).filter(i => i.priority === chosen)
  const shown = here.filter(i => i.status !== 'hidden')
  const sections = CATEGORIES.filter(category => shown.some(i => i.section === category))
  const isOpen = (category: Category) => turned[`${chosen}.${category}`] ?? (category === sections[0] || category === 'own')
  const hidden = here.filter(i => i.status === 'hidden')
  const amount = loaded?.budget?.amount ?? null

  const budgetWords = !sum || (sum.total === 0 && amount === null) ? `${t('budget.card')}. ${t('budget.startSub')}` : [
    t('budget.card'), money(sum.total), amount === null ? t('budget.planned') : t('budget.of', { amount: money(amount) }),
    amount !== null && (sum.total > amount ? t('budget.over', { amount: money(sum.total - amount) }) : t('budget.left', { amount: money(amount - sum.total) })),
  ].filter(Boolean).join('. ')

  function row(item: BabyItem) {
    const done = item.status === 'have'
    const options = ranked(item, loaded!.options)
    const pick = pickOf(item, options)
    const first = !pick && options.length > 1 && item.ranking.length ? t('firstChoice', { name: options[0].name }) : ''
    const state = [statusOf(item), pick?.name ?? first].filter(Boolean).join(' · ')
    const price = pick?.price != null && item.status !== 'gift' && item.status !== 'borrowed' ? money(pick.price) : ''
    const count = !pick && options.length ? t('options', { count: options.length }) : ''
    return (
      <View key={item.id} style={styles.row}>
        <TouchableOpacity style={styles.tickTouch} onPress={() => toggle(item)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={nameOf(item)}>
          <View style={[styles.tick, done && styles.tickDone]}>{done && <PenIcon name="check" size={20} color="#fff" />}</View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.rowMain}
          activeOpacity={0.6}
          onPress={() => openItem(item)}
          accessibilityRole="button"
          accessibilityLabel={[nameOf(item), state || whyOf(item), price, count].filter(Boolean).join('. ')}
        >
          <BabyArt id={item.id} size={44} />
          <View style={styles.rowWords}>
            <Text style={[styles.rowTitle, done && styles.rowTitleDone]}>{nameOf(item)}</Text>
            {state
              ? <Text style={styles.rowState} numberOfLines={2}>{state}</Text>
              : !!whyOf(item) && <Text style={styles.rowNote} numberOfLines={2}>{whyOf(item)}</Text>}
          </View>
          {!!price && <Text style={styles.price}>{price}</Text>}
          {!!count && <View style={styles.badge}><Text style={styles.badgeText}>{count}</Text></View>}
        </TouchableOpacity>
      </View>
    )
  }

  function foldHead(part: 'hidden' | 'skip', label: string) {
    return (
      <TouchableOpacity style={styles.foldHead} onPress={() => fold(part)} accessibilityRole="button" accessibilityState={{ expanded: unfolded === part }} accessibilityLabel={label}>
        <Text style={styles.foldTitle}>{label}</Text>
        <Ionicons name={unfolded === part ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </TouchableOpacity>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerSide} onPress={() => goBack(router, '/(tabs)/plan')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!loaded && (failed
          ? <LoadFailed title={t('loadFailed')} onRetry={retry} />
          : <ActivityIndicator color={colors.primary} style={styles.loading} />)}

        {loaded && sum && (
          <>
            <View style={styles.hero}>
              <View style={styles.heroWords}>
                <Text style={styles.title} accessibilityRole="header">{t('title')}</Text>
                <Text style={styles.heroSub}>{t('heroSub')}</Text>
              </View>
              <SleepingBaby width={132} />
            </View>

            <TouchableOpacity style={styles.budget} activeOpacity={0.8} onPress={() => router.push('/baby-budget')} accessibilityRole="button" accessibilityLabel={budgetWords}>
              <View style={styles.budgetHead}>
                <PenIcon name="wallet" size={22} color={colors.scheduledDot} />
                <Text style={styles.budgetLabel}>{t('budget.card')}</Text>
                <Ionicons name={forward} size={18} color={colors.scheduledDot} />
              </View>
              {sum.total > 0 || amount !== null ? (
                <>
                  <View style={styles.budgetLine}>
                    <Text style={styles.budgetTotal}>{money(sum.total)}</Text>
                    <Text style={styles.budgetOf}>{amount === null ? t('budget.planned') : t('budget.of', { amount: money(amount) })}</Text>
                  </View>
                  <BudgetBar sum={sum} amount={amount} />
                  <View style={styles.budgetFoot}>
                    <Text style={styles.budgetSmall}>{`${t('budget.bought')} ${money(sum.bought)}`}</Text>
                    {amount !== null && (
                      <Text style={[styles.budgetSmall, sum.total > amount && styles.over]}>
                        {sum.total > amount ? t('budget.over', { amount: money(sum.total - amount) }) : t('budget.left', { amount: money(amount - sum.total) })}
                      </Text>
                    )}
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.budgetStart}>{t('budget.start')}</Text>
                  <Text style={styles.budgetSmall}>{t('budget.startSub')}</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.picks}>
              {PRIORITIES.map(priority => {
                const { done, total } = countSorted(loaded.items.filter(i => i.priority === priority))
                const all = total > 0 && done === total
                const count = all ? t('countDone') : t('count', { done, total })
                const on = chosen === priority
                return (
                  <TouchableOpacity
                    key={priority}
                    style={[styles.pick, on && { backgroundColor: TINT[priority], borderColor: TINT[priority] }]}
                    activeOpacity={0.8}
                    onPress={() => choose(priority)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${t(`priority.${priority}`)}, ${count}`}
                  >
                    <Text style={styles.pickTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t(`priority.${priority}`)}</Text>
                    <Text style={[styles.pickCount, all && styles.pickCountDone]}>{count}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            <Text style={styles.sub}>{t(`sub.${chosen}`)}</Text>

            {sections.map(category => {
              const inside = shown.filter(i => i.section === category)
              const { done, total } = countSorted(inside)
              const look = CATEGORY_LOOK[category]
              const open = isOpen(category)
              const count = done === total ? t('countDone') : t('count', { done, total })
              return (
                <View key={category} style={styles.card}>
                  <TouchableOpacity
                    style={styles.cardHead}
                    activeOpacity={0.7}
                    onPress={() => { glide(); setTurned(now => ({ ...now, [`${chosen}.${category}`]: !open })) }}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    accessibilityLabel={`${t(`category.${category}`)}, ${count}`}
                  >
                    <View style={[styles.tile, { backgroundColor: look.color }]}><PenIcon name={look.icon} size={26} /></View>
                    <View style={styles.cardWords}>
                      <View style={styles.cardLine}>
                        <Text style={styles.cardTitle}>{t(`category.${category}`)}</Text>
                        <Text style={styles.cardCount}>{count}</Text>
                      </View>
                      <View style={styles.track}><View style={[styles.trackFill, { width: `${(done / total) * 100}%` }]} /></View>
                    </View>
                    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                  {open && (
                    <View style={styles.cardBody}>
                      {(category === 'room' || (category === 'clothes' && chosen === 'must')) && <Text style={styles.cardSub}>{t(`categorySub.${category}`)}</Text>}
                      {inside.map(row)}
                    </View>
                  )}
                </View>
              )
            })}

            {adding ? (
              <View style={styles.addRow}>
                <TextInput
                  style={[styles.input, isRTL && styles.inputRTL]}
                  value={text}
                  onChangeText={setText}
                  onSubmitEditing={add}
                  submitBehavior="submit"
                  returnKeyType="done"
                  autoFocus
                  maxLength={200}
                  placeholder={t('addPlaceholder')}
                  placeholderTextColor={colors.textSecondary}
                  accessibilityLabel={t('addPlaceholder')}
                />
                <TouchableOpacity style={styles.addBtn} onPress={add} accessibilityRole="button" accessibilityLabel={t('addButton')}>
                  <Ionicons name="checkmark" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.addOpen} onPress={() => { setText(''); setAdding(true) }} accessibilityRole="button" accessibilityLabel={t('add')}>
                <Ionicons name="add" size={20} color={colors.accentText} />
                <Text style={styles.addText}>{t('add')}</Text>
              </TouchableOpacity>
            )}

            {hidden.length > 0 && (
              <View style={styles.foldCard}>
                {foldHead('hidden', `${t('hiddenTitle')} (${hidden.length})`)}
                {unfolded === 'hidden' && hidden.map(item => (
                  <View key={item.id} style={styles.hiddenRow}>
                    <Text style={styles.hiddenText}>{nameOf(item)}</Text>
                    <TouchableOpacity style={styles.restoreBtn} onPress={() => updateItem(item, { status: 'todo' })} accessibilityRole="button" accessibilityLabel={t('restoreItem', { item: nameOf(item) })}>
                      <Text style={styles.addText}>{t('restore')}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.foldCard}>
              {foldHead('skip', t('skipTitle'))}
              {unfolded === 'skip' && (
                <View style={styles.skipList}>
                  <Text style={styles.rowNote}>{t('skipSub')}</Text>
                  {SKIP.map(id => (
                    <View key={id}>
                      <Text style={styles.rowTitle}>{t(`skip.${id}`)}</Text>
                      <Text style={styles.rowNote}>{t(`skipWhy.${id}`)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {chosen !== 'later' && <Text style={styles.intro}>{t('tip')}</Text>}
            <Text style={styles.intro}>{t('intro')}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: spacing.sm },
  headerSide:  { minWidth: 56, alignItems: 'flex-start' },
  scroll:      { paddingHorizontal: 20, paddingTop: spacing.xs, paddingBottom: 56 },
  loading:     { marginTop: spacing.lg },

  hero:      { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  heroWords: { flex: 1, paddingBottom: 18 },
  title:     { fontFamily: fonts.headlineBold, fontSize: 28, lineHeight: 36, color: colors.textPrimary },
  heroSub:   { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: 4 },

  budget:      { backgroundColor: colors.sage, borderRadius: radius.xl, padding: 18, marginBottom: 18 },
  budgetHead:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  budgetLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.scheduledDot },
  budgetStart: { fontFamily: fonts.headline, fontSize: 19, lineHeight: 26, color: colors.textPrimary, marginTop: 8, marginBottom: 2 },
  budgetLine:  { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8, marginTop: 6, marginBottom: 12 },
  budgetTotal: { fontFamily: fonts.headlineBold, fontSize: 32, lineHeight: 42, color: colors.textPrimary },
  budgetOf:    { fontSize: 14, color: colors.scheduledDot },
  budgetFoot:  { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, marginTop: 8 },
  budgetSmall: { fontSize: 13.5, lineHeight: 19, color: colors.scheduledDot },
  over:        { fontWeight: '700', color: colors.accentText },

  picks:         { flexDirection: 'row', gap: 8 },
  pick:          { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  pickTitle:     { fontFamily: fonts.headline, fontSize: 14, lineHeight: 20, color: colors.textPrimary },
  pickCount:     { fontSize: 12.5, color: colors.textMuted },
  pickCountDone: { fontWeight: '700', color: colors.scheduledDot },
  sub:           { fontSize: 13.5, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginTop: 10, marginBottom: 14 },

  card:      { backgroundColor: colors.card, borderRadius: radius.lg, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  cardHead:  { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  tile:      { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardWords: { flex: 1, gap: 7 },
  cardLine:  { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  cardTitle: { flex: 1, fontFamily: fonts.headline, fontSize: 16.5, lineHeight: 22, color: colors.textPrimary },
  cardCount: { fontSize: 13, fontWeight: '700', color: colors.scheduledDot },
  track:     { height: 6, borderRadius: 3, backgroundColor: colors.neutralChip, flexDirection: 'row', overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: colors.scheduledDot },
  cardBody:  { paddingHorizontal: 14, paddingBottom: 6 },
  cardSub:   { fontSize: 13, lineHeight: 18, color: colors.textMuted, marginBottom: 4 },

  row:          { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border },
  tickTouch:    { width: 42, minHeight: 60, justifyContent: 'center' },
  tick:         { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.neutralChipDeep, alignItems: 'center', justifyContent: 'center' },
  tickDone:     { borderColor: colors.scheduledDot, backgroundColor: colors.scheduledDot },
  rowMain:      { flex: 1, minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  rowWords:     { flex: 1 },
  rowTitle:     { fontSize: 16, lineHeight: 22, color: colors.textPrimary },
  rowTitleDone: { color: colors.textMuted },
  rowNote:      { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  rowState:     { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.scheduledDot },
  price:        { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  badge:        { backgroundColor: colors.peach, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText:    { fontSize: 12, fontWeight: '700', color: colors.accentText },

  addOpen:  { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.peachDeep, marginBottom: 14 },
  addText:  { fontSize: 14.5, fontWeight: '700', color: colors.accentText },
  addRow:   { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: 14 },
  input:    { flex: 1, minHeight: 48, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, fontSize: 16, color: colors.textPrimary },
  inputRTL: { textAlign: 'right' },
  addBtn:   { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.textPrimary },

  foldCard:   { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, marginBottom: 10 },
  foldHead:   { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foldTitle:  { fontSize: 14, fontWeight: '700', color: colors.textMuted },
  hiddenRow:  { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hiddenText: { flex: 1, fontSize: 14.5, color: colors.textMuted },
  restoreBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.xs },
  skipList:   { gap: spacing.sm, paddingBottom: 16 },
  intro:      { fontSize: 13, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm },
})
