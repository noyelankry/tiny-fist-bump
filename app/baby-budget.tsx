import { useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { BabyArt } from '../components/babyArt'
import { BudgetBar } from '../components/BudgetBar'
import { CATEGORY_LOOK } from '../components/categoryLook'
import { Chip } from '../components/Chip'
import { LoadFailed } from '../components/LoadFailed'
import { PenIcon } from '../components/PenIcon'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { showAlert } from '../lib/alert'
import { CURRENCIES, parsePrice, WHENS, type Currency } from '../lib/babyBudget'
import type { BabyItem } from '../lib/babyItems'
import { saveBudget } from '../lib/babyList'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useBabyList } from '../lib/useBabyList'

export default function BabyBudgetScreen() {
  const router = useRouter()
  const { t } = useTranslation('babyList')
  const { t: tCommon } = useTranslation('common')
  const { isRTL } = useLanguage()
  const { back, forward } = useDirectionalIcon()
  const { loaded, sum, currency, failed, retry, money, nameOf } = useBabyList()
  const [editing, setEditing] = useState<{ text: string; currency: Currency } | null>(null)
  const amount = loaded?.budget?.amount ?? null

  function save() {
    if (!editing) return
    const value = parsePrice(editing.text)
    if (value === undefined) return showAlert(t('budget.yours'), t('budget.badPrice'))
    setEditing(null)
    saveBudget({ amount: value, currency: editing.currency })
  }

  function line(item: BabyItem, name: string | null, price: string) {
    return (
      <TouchableOpacity key={item.id} style={styles.line} activeOpacity={0.6} onPress={() => router.push({ pathname: '/baby-item', params: { id: item.id } })} accessibilityRole="button" accessibilityLabel={[nameOf(item), name, price].filter(Boolean).join('. ')}>
        <BabyArt id={item.id} size={40} />
        <View style={styles.words}>
          <Text style={styles.lineTitle}>{nameOf(item)}</Text>
          {!!name && <Text style={styles.small} numberOfLines={1}>{name}</Text>}
        </View>
        <Text style={styles.linePrice}>{price}</Text>
        <Ionicons name={forward} size={16} color={colors.neutralChipDeep} />
      </TouchableOpacity>
    )
  }

  const over = sum && amount !== null ? sum.total - amount : 0
  const wouldBeOver = sum && amount !== null && over <= 0 && sum.undecided.length ? sum.total + sum.low - amount : 0

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerSide} onPress={() => goBack(router, '/baby-list')} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('budget.title')}</Text>
        <View style={styles.headerSide} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!loaded && (failed
          ? <LoadFailed title={t('loadFailed')} onRetry={retry} />
          : <ActivityIndicator color={colors.primary} style={styles.loading} />)}

        {loaded && sum && (
          <>
            <View style={styles.hero}>
              <View style={styles.keyHead}><PenIcon name="wallet" size={22} color={colors.scheduledDot} /><Text style={styles.heroLabel}>{t('budget.card')}</Text></View>
              <Text style={styles.total}>{money(sum.total)}</Text>
              <Text style={styles.of}>{amount === null ? t('budget.planned') : t('budget.of', { amount: money(amount) })}</Text>
              <View style={styles.bar}><BudgetBar sum={sum} amount={amount} /></View>
              <View style={styles.pair}>
                <Key color={colors.scheduledDot} label={t('budget.bought')} value={money(sum.bought)} />
                <Key color={over > 0 ? colors.primary : colors.sageDeep} label={t('budget.toBuy')} value={money(sum.toBuy)} />
              </View>
              {amount !== null && (
                <Text style={[styles.verdict, over > 0 && styles.over]}>
                  {over > 0 ? t('budget.over', { amount: money(over) }) : t('budget.left', { amount: money(-over) })}
                </Text>
              )}
              {over > 0 && sum.niceToBuy > 0 && <Text style={styles.advice}>{t('budget.overSub', { amount: money(sum.niceToBuy) })}</Text>}
              {wouldBeOver > 0 && <Text style={styles.advice}>{t('budget.wouldBeOver', { amount: money(wouldBeOver) })}</Text>}
            </View>

            {editing ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('budget.yours')}</Text>
                <View style={styles.amount}>
                  <Text style={styles.sign}>{CURRENCIES[editing.currency]}</Text>
                  <TextInput style={[styles.input, isRTL && styles.inputRTL]} value={editing.text} onChangeText={text => setEditing({ ...editing, text })} onSubmitEditing={save} keyboardType="decimal-pad" autoFocus maxLength={14} placeholder="0" placeholderTextColor={colors.textSecondary} accessibilityLabel={t('budget.yours')} />
                </View>
                <Text style={styles.small}>{t('budget.amountHint')}</Text>
                <View style={styles.chips}>
                  {(Object.keys(CURRENCIES) as Currency[]).map(c => <Chip key={c} label={CURRENCIES[c]} on={editing.currency === c} onPress={() => setEditing({ ...editing, currency: c })} />)}
                </View>
                <TouchableOpacity style={styles.save} onPress={save} accessibilityRole="button" accessibilityLabel={t('budget.save')}><Text style={styles.saveText}>{t('budget.save')}</Text></TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.set} activeOpacity={0.7} onPress={() => setEditing({ text: amount?.toString() ?? '', currency })} accessibilityRole="button" accessibilityLabel={amount === null ? t('budget.set') : `${t('budget.yours')}, ${money(amount)}`}>
                <Text style={styles.setText}>{amount === null ? t('budget.set') : t('budget.yours')}</Text>
                {amount !== null && <Text style={styles.setText}>{money(amount)}</Text>}
                <Ionicons name="pencil" size={16} color={colors.accentText} />
              </TouchableOpacity>
            )}

            {sum.byCategory.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle} accessibilityRole="header">{t('budget.byCategory')}</Text>
                {sum.byCategory.map(({ category, total }) => (
                  <View key={category} style={styles.split}>
                    <View style={[styles.tile, { backgroundColor: CATEGORY_LOOK[category].color }]}><PenIcon name={CATEGORY_LOOK[category].icon} size={21} /></View>
                    <View style={styles.words}>
                      <View style={styles.splitHead}>
                        <Text style={styles.lineTitle}>{t(`category.${category}`)}</Text>
                        <Text style={styles.linePrice}>{money(total)}</Text>
                      </View>
                      <View style={styles.splitTrack}><View style={[styles.splitFill, { width: `${(total / sum.total) * 100}%` }]} /></View>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle} accessibilityRole="header">{t('budget.linesTitle')}</Text>
              {sum.lines.length === 0 && <Text style={styles.small}>{t('budget.noneYet')}</Text>}
              {[...WHENS, null].map(when => {
                const lines = sum.lines.filter(l => !l.bought && l.option.buy_when === when)
                return lines.length > 0 && (
                  <View key={when ?? 'none'} style={styles.group}>
                    <Text style={styles.groupTitle}>{t(`when.${when ?? 'none'}`)}</Text>
                    {lines.map(l => line(l.item, l.option.name, money(l.option.price!)))}
                  </View>
                )
              })}
              {sum.bought > 0 && (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>{t('budget.bought')}</Text>
                  {sum.lines.filter(l => l.bought).map(l => line(l.item, l.option.name, money(l.option.price!)))}
                </View>
              )}
            </View>

            {sum.undecided.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle} accessibilityRole="header">{t('budget.undecidedTitle')}</Text>
                <Text style={styles.small}>{t('budget.undecidedSub')}</Text>
                {sum.undecided.map(u => line(u.item, t('options', { count: u.count }), u.low === u.high ? money(u.low) : t('budget.between', { low: money(u.low), high: money(u.high) })))}
              </View>
            )}

            {sum.mustsWithoutPrice > 0 && <Text style={styles.foot}>{t('budget.missing', { count: sum.mustsWithoutPrice })}</Text>}
            <Text style={styles.foot}>{t('budget.free')}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

function Key({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.key}>
      <View style={styles.keyHead}><View style={[styles.dot, { backgroundColor: color }]} /><Text style={styles.keyLabel}>{label}</Text></View>
      <Text style={styles.keyValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.background },
  header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: spacing.sm },
  headerSide:  { minWidth: 56, alignItems: 'flex-start' },
  headerTitle: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary },
  scroll:      { paddingHorizontal: 20, paddingTop: spacing.xs, paddingBottom: 56 },
  loading:     { marginTop: spacing.lg },

  hero:     { backgroundColor: colors.sage, borderRadius: radius.xl, padding: 20, marginBottom: 14 },
  heroLabel: { fontSize: 14, fontWeight: '700', color: colors.scheduledDot },
  total:    { fontFamily: fonts.headlineBold, fontSize: 40, lineHeight: 52, color: colors.textPrimary },
  of:       { fontSize: 15, color: colors.scheduledDot },
  bar:      { marginTop: 14, marginBottom: 14 },
  pair:     { flexDirection: 'row', gap: 16 },
  key:      { flex: 1 },
  keyHead:  { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot:      { width: 10, height: 10, borderRadius: 5 },
  keyLabel: { fontSize: 13.5, color: colors.scheduledDot },
  keyValue: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  verdict:  { fontFamily: fonts.headline, fontSize: 16, lineHeight: 23, color: colors.scheduledDot, marginTop: 14 },
  over:     { color: colors.accentText },
  advice:   { fontSize: 14, lineHeight: 20, color: colors.textPrimary, marginTop: 4 },

  set:      { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginBottom: 14 },
  setText:  { fontSize: 15, fontWeight: '700', color: colors.accentText },
  amount:   { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1.5, borderBottomColor: colors.border, marginBottom: 8 },
  sign:     { fontSize: 24, fontWeight: '700', color: colors.textMuted },
  input:    { flex: 1, minHeight: 56, fontSize: 26, color: colors.textPrimary },
  inputRTL: { textAlign: 'right' },
  chips:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  save:     { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  saveText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  card:       { backgroundColor: colors.card, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: 18, marginBottom: 14 },
  cardTitle:  { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary, marginBottom: 6 },
  split:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  tile:       { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  splitHead:  { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  splitTrack: { height: 8, borderRadius: 4, backgroundColor: colors.neutralChip, flexDirection: 'row', overflow: 'hidden' },
  splitFill:  { height: 8, borderRadius: 4, backgroundColor: colors.sageDeep },
  group:      { marginTop: 8 },
  groupTitle: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  line:       { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  words:      { flex: 1 },
  lineTitle:  { fontSize: 15.5, lineHeight: 21, color: colors.textPrimary },
  linePrice:  { flexShrink: 0, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  small:      { fontSize: 13, lineHeight: 18, color: colors.textMuted },
  foot:       { fontSize: 13, lineHeight: 19, color: colors.textMuted, textAlign: 'center', marginTop: 6 },
})
