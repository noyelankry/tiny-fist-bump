import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { BabyArt, Sparks } from '../components/babyArt'
import { CATEGORY_LOOK } from '../components/categoryLook'
import { Chip } from '../components/Chip'
import { LoadFailed } from '../components/LoadFailed'
import { PenIcon } from '../components/PenIcon'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { confirmAction } from '../lib/alert'
import { cheapest, linkOf, moved, pickOf, ranked, type BabyOption } from '../lib/babyBudget'
import { PRIORITIES, WAYS, type BabyItem, type Way } from '../lib/babyItems'
import { babyStore, updateItem } from '../lib/babyList'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useBabyList } from '../lib/useBabyList'
import { useSettling } from '../lib/useChecklist'

const PRIORITY_TINT = { must: colors.peachDeep, nice: colors.lavender, later: colors.cream }

export default function BabyItemScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t } = useTranslation('babyList')
  const { t: tCommon } = useTranslation('common')
  const { back } = useDirectionalIcon()
  const { loaded, failed, retry, money, nameOf, whyOf, moreOf, lookOf, wayLabel, isPartner } = useBabyList()
  const { glide } = useSettling()
  const leave = () => goBack(router, '/baby-list')

  const item = loaded?.items.find(i => i.id === id)
  const gone = !!loaded && !item
  // Deleted here or on the other phone.
  useEffect(() => { if (gone) leave() }, [gone])

  function remove(target: BabyItem) {
    if (target.title === null) {
      updateItem(target, { status: 'hidden' })
      return leave()
    }
    confirmAction({ title: t('removeTitle'), message: target.title, yes: t('delete'), no: tCommon('cancel') }, () => {
      babyStore.change(now => now.filter(i => i.id !== target.id), now => [...now, target], babyStore.remove(target.id))
    })
  }

  function move(option: BabyOption, target: BabyItem, all: BabyOption[], by: -1 | 1) {
    glide()
    updateItem(target, { ranking: moved(all, option.id, by) })
  }

  function product(option: BabyOption, target: BabyItem, all: BabyOption[]) {
    const place = all.indexOf(option) + 1
    const compared = all.length > 1
    const picked = pickOf(target, all)?.id === option.id
    const link = linkOf(option.shop)
    const facts = [link?.name ?? option.shop, option.buy_when && t(`when.${option.buy_when}`)].filter(Boolean).join(' · ')
    const price = option.price === null ? '' : money(option.price)
    return (
      <View key={option.id} style={[styles.product, picked && styles.productPicked]}>
        {picked && <View style={styles.ribbon}><Ionicons name="heart" size={13} color={colors.accentText} /><Text style={styles.ribbonText}>{t('product.picked')}</Text></View>}
        <View style={styles.productTop}>
          <TouchableOpacity
            style={styles.productMain}
            activeOpacity={0.6}
            onPress={() => router.push({ pathname: '/baby-product', params: { item: target.id, id: option.id } })}
            accessibilityRole="button"
            accessibilityLabel={[t('product.edit', { name: option.name }), compared && t('product.place', { place }), price, facts, option.note].filter(Boolean).join('. ')}
          >
            <View style={[styles.thumb, { backgroundColor: CATEGORY_LOOK[target.section].color }]}>
              <BabyArt id={target.id} size={58} />
              {compared && <View style={[styles.place, place === 1 && styles.placeFirst]}><Text style={[styles.placeText, place === 1 && styles.placeTextFirst]}>{place}</Text></View>}
            </View>
            <View style={styles.topWords}>
              <Text style={styles.productName}>{option.name}</Text>
              {!!facts && <Text style={styles.facts}>{facts}</Text>}
              {!!price && (
                <View style={styles.priceLine}>
                  <Text style={styles.productPrice}>{price}</Text>
                  {cheapest(all) === option.id && <View style={styles.tag}><Text style={styles.tagText}>{t('product.cheapest')}</Text></View>}
                </View>
              )}
            </View>
          </TouchableOpacity>
          {picked && (
            <TouchableOpacity style={styles.checked} activeOpacity={0.8} onPress={() => updateItem(target, { chosen: null })} accessibilityRole="button" accessibilityState={{ selected: true }} accessibilityLabel={t('product.pickedItem', { name: option.name })}>
              <PenIcon name="check" size={26} color="#fff" />
            </TouchableOpacity>
          )}
        </View>
        {!!option.note && <Text style={styles.productNote}>{option.note}</Text>}

        {(!picked || !!link || compared) && (
          <View style={styles.productButtons}>
            {!picked && (
              <TouchableOpacity style={styles.pickBtn} activeOpacity={0.8} onPress={() => updateItem(target, { chosen: option.id })} accessibilityRole="button" accessibilityLabel={t('product.pickItem', { name: option.name })}>
                <Text style={styles.pickText}>{t('product.pick')}</Text>
              </TouchableOpacity>
            )}
            {link && (
              <TouchableOpacity style={styles.linkBtn} onPress={() => { Linking.openURL(link.url).catch(() => {}) }} accessibilityRole="link" accessibilityLabel={t('product.open', { name: link.name })}>
                <Ionicons name="open-outline" size={18} color={colors.accentText} />
                <Text style={styles.linkText}>{t('product.link')}</Text>
              </TouchableOpacity>
            )}
            {compared && (
              <View style={styles.arrows}>
                {([-1, 1] as const).map(by => {
                  const end = by === -1 ? place === 1 : place === all.length
                  return (
                    <TouchableOpacity key={by} style={[styles.arrow, end && styles.arrowOff]} disabled={end} onPress={() => move(option, target, all, by)} accessibilityRole="button" accessibilityState={{ disabled: end }} accessibilityLabel={t(by === -1 ? 'product.up' : 'product.down', { name: option.name })}>
                      <Ionicons name={by === -1 ? 'arrow-up' : 'arrow-down'} size={19} color={colors.textPrimary} />
                    </TouchableOpacity>
                  )
                })}
              </View>
            )}
          </View>
        )}
      </View>
    )
  }

  const options = item ? ranked(item, loaded!.options) : []
  const pick = item ? pickOf(item, options) : null
  const counted = pick?.price != null && item?.status !== 'gift' && item?.status !== 'borrowed' && item?.status !== 'hidden' ? money(pick.price) : ''
  const look = item ? lookOf(item) : []
  // Whoever is looking comes first.
  const ways: Way[] = isPartner ? ['partner', 'owner', 'ordered', 'borrowed', 'gift'] : [...WAYS]

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={leave} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
          <Ionicons name={back} size={26} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!loaded && (failed
          ? <LoadFailed title={t('loadFailed')} onRetry={retry} />
          : <ActivityIndicator color={colors.primary} style={styles.loading} />)}

        {item && (
          <>
            <View style={styles.top}>
              <BabyArt id={item.id} size={132} />
              <View style={styles.sparks}><Sparks /></View>
              <View style={styles.topWords}>
                <Text style={styles.title} accessibilityRole="header">{nameOf(item)}</Text>
                <View style={[styles.badge, { backgroundColor: PRIORITY_TINT[item.priority] }]}><Text style={styles.badgeText}>{t(`priority.${item.priority}`)}</Text></View>
                <Text style={styles.meta}>{`${t(`category.${item.section}`)} · ${t(`phase.${item.priority}`)}`}</Text>
              </View>
            </View>

            {!!whyOf(item) && (
              <View style={styles.guide}>
                <View style={styles.guideHead}>
                  <PenIcon name="bulb" size={30} />
                  <View style={styles.topWords}>
                    <Text style={styles.guideTitle}>{t('guide')}</Text>
                    <Text style={styles.guideText}>{whyOf(item)}</Text>
                  </View>
                </View>
                {look.length > 0 && (
                  <View style={styles.guidePart}>
                    <Text style={styles.guideTitle}>{t('lookTitle')}</Text>
                    {look.map(point => (
                      <View key={point} style={styles.point}>
                        <View style={styles.pointCheck}><PenIcon name="check" size={15} color="#fff" /></View>
                        <Text style={[styles.guideText, styles.topWords]}>{point}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {!!moreOf(item) && (
                  <View style={[styles.guidePart, styles.point]}>
                    <PenIcon name="info" size={22} />
                    <View style={styles.topWords}>
                      <Text style={styles.guideTitle}>{t('goodToKnow')}</Text>
                      <Text style={styles.guideText}>{moreOf(item)}</Text>
                    </View>
                  </View>
                )}
              </View>
            )}

            <Text style={styles.section} accessibilityRole="header">{t('product.title')}</Text>
            {options.length === 0 && <Text style={styles.empty}>{t('product.empty')}</Text>}
            {options.length > 1 && <Text style={styles.empty}>{t('product.order')}</Text>}
            {options.map(option => product(option, item, options))}
            {!!counted && (
              <TouchableOpacity style={styles.counted} activeOpacity={0.7} onPress={() => router.push('/baby-budget')} accessibilityRole="button" accessibilityLabel={`${t('product.inBudget')}, ${counted}`}>
                <PenIcon name="wallet" size={26} color={colors.scheduledDot} />
                <Text style={styles.countedText}>{t('product.inBudget')}</Text>
                <Text style={styles.countedPrice}>{counted}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.add} activeOpacity={0.7} onPress={() => router.push({ pathname: '/baby-product', params: { item: item.id } })} accessibilityRole="button" accessibilityLabel={t('product.add')}>
              <Ionicons name="add" size={22} color={colors.textPrimary} />
              <Text style={styles.pickText}>{t('product.add')}</Text>
            </TouchableOpacity>

            <Text style={styles.section} accessibilityRole="header">{t('howTitle')}</Text>
            <View style={styles.chips}>
              {ways.map(way => <Chip key={way} label={wayLabel(way)} on={item.status === way} onPress={() => updateItem(item, { status: item.status === way ? 'todo' : way })} />)}
              <Chip label={t('haveIt')} on={item.status === 'have'} onPress={() => updateItem(item, { status: item.status === 'have' ? 'todo' : 'have' })} />
            </View>

            <Text style={styles.section} accessibilityRole="header">{t('moveTitle')}</Text>
            <View style={styles.chips}>
              {PRIORITIES.map(priority => <Chip key={priority} label={t(`priority.${priority}`)} on={item.priority === priority} onPress={() => { if (item.priority !== priority) updateItem(item, { priority }) }} />)}
            </View>

            <NoteField key={item.id} value={item.note} label={t('noteLabel', { item: nameOf(item) })} placeholder={t('notePlaceholder')} onSave={note => updateItem(item, { note })} />

            <TouchableOpacity style={styles.remove} onPress={() => remove(item)} accessibilityRole="button" accessibilityLabel={t(item.title === null ? 'notNeeded' : 'remove', { item: nameOf(item) })}>
              <Text style={styles.removeText}>{t(item.title === null ? 'notNeeded' : 'delete')}</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

/** Saves when they leave the field, or the page with it still open. */
function NoteField({ value, label, placeholder, onSave }: { value: string | null; label: string; placeholder: string; onSave: (note: string | null) => void }) {
  const { isRTL } = useLanguage()
  const [draft, setDraft] = useState(value ?? '')
  const saved = useRef(value ?? '')
  const save = useRef(() => {})
  save.current = () => {
    const note = draft.trim()
    if (note === saved.current) return
    saved.current = note
    onSave(note || null)
  }
  useEffect(() => () => save.current(), [])
  return (
    <TextInput
      style={[styles.note, isRTL && styles.inputRTL]}
      value={draft}
      onChangeText={setDraft}
      onBlur={() => save.current()}
      returnKeyType="done"
      maxLength={200}
      placeholder={placeholder}
      placeholderTextColor={colors.textSecondary}
      accessibilityLabel={label}
    />
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header:    { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: spacing.sm },
  scroll:    { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 56 },
  loading:   { marginTop: spacing.lg },

  top:      { flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 18 },
  sparks:   { position: 'absolute', top: 0, start: 110 },
  topWords: { flex: 1 },
  title:    { fontFamily: fonts.headlineBold, fontSize: 26, lineHeight: 34, color: colors.textPrimary },
  badge:    { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 5, marginTop: 6, marginBottom: 8 },
  badgeText: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  meta:     { fontSize: 14, lineHeight: 20, color: colors.textMuted },

  guide:      { backgroundColor: '#FBEBDD', borderRadius: radius.xl, padding: 18 },
  guideHead:  { flexDirection: 'row', gap: 12 },
  guidePart:  { borderTopWidth: 1, borderTopColor: colors.peachDeep, marginTop: 14, paddingTop: 14 },
  guideTitle: { fontFamily: fonts.headline, fontSize: 15.5, lineHeight: 22, color: colors.textPrimary },
  guideText:  { fontSize: 14.5, lineHeight: 21, color: colors.textPrimary },
  point:      { flexDirection: 'row', gap: 10, marginTop: 8 },
  pointCheck: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scheduledDot },

  section: { fontFamily: fonts.headline, fontSize: 17, color: colors.textPrimary, marginTop: 26, marginBottom: 10 },
  empty:   { fontSize: 14, lineHeight: 20, color: colors.textMuted, marginBottom: 12 },
  chips:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  product:        { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, padding: 14, marginBottom: 12 },
  productPicked:  { borderColor: colors.scheduledDot, backgroundColor: '#F3F7F1', paddingTop: 22, marginTop: 10 },
  ribbon:         { position: 'absolute', top: -13, start: 14, zIndex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FBE3B0', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 },
  ribbonText:     { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  productTop:     { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  productMain:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb:          { width: 78, height: 78, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  productName:    { fontSize: 16.5, lineHeight: 23, fontWeight: '700', color: colors.textPrimary },
  facts:          { fontSize: 13.5, lineHeight: 19, color: colors.textMuted },
  priceLine:      { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 10, marginTop: 2 },
  productPrice:   { fontFamily: fonts.headline, fontSize: 19, lineHeight: 27, color: colors.textPrimary },
  tag:            { backgroundColor: colors.sage, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  tagText:        { fontSize: 12, fontWeight: '700', color: colors.scheduledDot },
  checked:        { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scheduledDot },
  productNote:    { fontSize: 14, lineHeight: 20, color: colors.textPrimary, marginTop: 10 },
  place:          { position: 'absolute', top: -6, start: -6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutralChip, borderWidth: 2, borderColor: colors.card },
  placeFirst:     { backgroundColor: colors.textPrimary },
  placeText:      { fontSize: 13, lineHeight: 17, fontWeight: '700', color: colors.textMuted },
  placeTextFirst: { color: '#fff' },
  productButtons: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  pickBtn:        { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.textPrimary },
  pickText:       { fontSize: 14.5, fontWeight: '700', color: colors.textPrimary },
  linkBtn:        { flexShrink: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  linkText:       { flexShrink: 1, fontSize: 14.5, fontWeight: '700', color: colors.accentText },
  arrows:         { flexDirection: 'row', gap: 6, marginStart: 'auto' },
  arrow:          { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutralChip },
  arrowOff:       { opacity: 0.35 },
  counted:        { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, marginBottom: 8 },
  countedText:    { flex: 1, fontSize: 15, color: colors.textPrimary },
  countedPrice:   { fontFamily: fonts.headline, fontSize: 20, lineHeight: 28, color: colors.scheduledDot },

  add:        { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.textPrimary, backgroundColor: colors.card },
  note:       { minHeight: 48, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, fontSize: 16, color: colors.textPrimary, marginTop: 20 },
  inputRTL:   { textAlign: 'right' },
  remove:     { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  removeText: { fontSize: 14.5, fontWeight: '700', color: colors.accentText },
})
