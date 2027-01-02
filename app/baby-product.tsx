import { useEffect, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { BabyArt } from '../components/babyArt'
import { Chip } from '../components/Chip'
import { PenIcon } from '../components/PenIcon'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { confirmAction, showAlert } from '../lib/alert'
import { CURRENCIES, parsePrice, pickOf, WHENS, type BabyOption, type When } from '../lib/babyBudget'
import { addOption, removeOption, saveBudget, updateItem, updateOption } from '../lib/babyList'
import { ownItemId } from '../lib/checklist'
import { useLanguage } from '../lib/i18n/LanguageProvider'
import { useDirectionalIcon } from '../lib/i18n/useDirectionalIcon'
import { goBack } from '../lib/navigation'
import { colors, spacing, radius, fonts } from '../lib/theme'
import { useBabyList } from '../lib/useBabyList'

type Form = { name: string; price: string; shop: string; note: string; when: When | null }

export default function BabyProductScreen() {
  const router = useRouter()
  const { item: itemId, id } = useLocalSearchParams<{ item: string; id?: string }>()
  const { t } = useTranslation('babyList')
  const { t: tCommon } = useTranslation('common')
  const { isRTL } = useLanguage()
  const { back } = useDirectionalIcon()
  const { loaded, currency, nameOf } = useBabyList()
  const existing = loaded?.options.find(o => o.id === id)
  const item = loaded?.items.find(i => i.id === itemId)
  const read = (o?: BabyOption): Form => ({ name: o?.name ?? '', price: o?.price?.toString() ?? '', shop: o?.shop ?? '', note: o?.note ?? '', when: o?.buy_when ?? null })
  const [form, setForm] = useState<Form | null>(() => (existing || !id ? read(existing) : null))
  const wasPicked = !!item && !!existing && pickOf(item, loaded!.options)?.id === existing.id
  // Null until they touch the switch.
  const [picked, setPicked] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const leave = () => goBack(router, { pathname: '/baby-item', params: { id: itemId } })
  const set = (fields: Partial<Form>) => setForm(now => now && { ...now, ...fields })

  // Opened straight from a link, before anything was loaded.
  useEffect(() => {
    if (form || !loaded) return
    if (existing) setForm(read(existing))
    else leave()
  }, [loaded, existing])

  async function save() {
    if (!form) return
    const name = form.name.trim()
    const price = parsePrice(form.price)
    if (!name) return showAlert(t('product.missingName'), t('product.missingNameBody'))
    if (price === undefined) return showAlert(t('product.price'), t('budget.badPrice'))
    const fields = { name, price, shop: form.shop.trim() || null, note: form.note.trim() || null, buy_when: form.when }
    const newId = ownItemId()
    setSaving(true)
    const saved = await (existing
      ? updateOption(existing, fields)
      : addOption({ id: newId, item_id: itemId, ...fields }))
    setSaving(false)
    if (!saved) return
    // From the first price on, both phones show the same currency.
    if (price !== null && loaded && !loaded.budget) saveBudget({ amount: null, currency })
    if (item && picked !== null && picked !== wasPicked) updateItem(item, { chosen: picked ? existing?.id ?? newId : null })
    leave()
  }

  function remove(option: BabyOption) {
    confirmAction({ title: t('product.removeTitle'), message: option.name, yes: t('delete'), no: tCommon('cancel') }, () => {
      removeOption(option)
      leave()
    })
  }

  const input = [styles.input, isRTL && styles.inputRTL]
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <View style={styles.header}>
          <TouchableOpacity onPress={leave} hitSlop={8} accessibilityRole="button" accessibilityLabel={tCommon('back')}>
            <Ionicons name={back} size={26} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {form && (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.top}>
              <View style={styles.fill}>
                <Text style={styles.title} accessibilityRole="header">{t(id ? 'product.editTitle' : 'product.newTitle')}</Text>
                <Text style={styles.forItem}>{item ? nameOf(item) : ' '}</Text>
              </View>
              <BabyArt id={itemId} size={72} />
            </View>

            <Field label={t('product.name')}>
              <TextInput style={input} value={form.name} onChangeText={name => set({ name })} placeholder={t('product.namePlaceholder')} placeholderTextColor={colors.textSecondary} maxLength={120} autoFocus={!id} accessibilityLabel={t('product.name')} />
            </Field>

            <Field label={t('product.price')} hint={t('product.priceHint')}>
              <View style={styles.money}>
                <Text style={styles.sign}>{CURRENCIES[currency]}</Text>
                <TextInput style={[styles.moneyInput, isRTL && styles.inputRTL]} value={form.price} onChangeText={price => set({ price })} keyboardType="decimal-pad" placeholder={t('product.pricePlaceholder')} placeholderTextColor={colors.textSecondary} maxLength={14} accessibilityLabel={t('product.price')} />
              </View>
            </Field>

            <Field label={t('product.shop')}>
              <TextInput style={input} value={form.shop} onChangeText={shop => set({ shop })} placeholder={t('product.shopPlaceholder')} placeholderTextColor={colors.textSecondary} maxLength={500} autoCapitalize="none" accessibilityLabel={t('product.shop')} />
            </Field>

            <Field label={t('product.when')}>
              <View style={styles.chips}>
                {WHENS.map(when => <Chip key={when} label={t(`when.${when}`)} on={form.when === when} onPress={() => set({ when: form.when === when ? null : when })} />)}
              </View>
            </Field>

            <Field label={t('product.note')}>
              <TextInput style={[...input, styles.multiline]} value={form.note} onChangeText={note => set({ note })} placeholder={t('product.notePlaceholder')} placeholderTextColor={colors.textSecondary} maxLength={500} multiline accessibilityLabel={t('product.note')} />
            </Field>

            <View style={styles.use}>
              <PenIcon name="wallet" size={26} color={colors.scheduledDot} />
              <View style={styles.fill}>
                <Text style={styles.useTitle}>{t('product.use')}</Text>
                <Text style={styles.useSub}>{t('product.useSub')}</Text>
              </View>
              <Switch value={picked ?? wasPicked} onValueChange={setPicked} trackColor={{ true: colors.scheduledDot, false: colors.neutralChipDeep }} thumbColor="#fff" accessibilityLabel={t('product.use')} />
            </View>

            <TouchableOpacity style={[styles.save, saving && styles.busy]} onPress={save} disabled={saving} accessibilityRole="button" accessibilityLabel={t('product.save')}>
              <Text style={styles.saveText}>{t('product.save')}</Text>
            </TouchableOpacity>
            {existing && (
              <TouchableOpacity style={styles.remove} onPress={() => remove(existing)} disabled={saving} accessibilityRole="button" accessibilityLabel={t('product.remove')}>
                <Text style={styles.removeText}>{t('product.remove')}</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  fill:      { flex: 1 },
  header:    { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: spacing.sm },
  scroll:    { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 56 },
  title:     { fontFamily: fonts.headlineBold, fontSize: 24, lineHeight: 31, color: colors.textPrimary },
  forItem:   { fontSize: 14, color: colors.textMuted },

  top:        { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  use:        { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.sage, borderRadius: radius.lg, padding: 16, marginBottom: 20 },
  useTitle:   { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.textPrimary },
  useSub:     { fontSize: 13.5, lineHeight: 19, color: colors.scheduledDot },
  field:      { marginBottom: 20 },
  label:      { fontSize: 14, fontWeight: '700', color: colors.textPrimary, marginBottom: 8 },
  hint:       { fontSize: 13, lineHeight: 18, color: colors.textMuted, marginTop: 6 },
  input:      { minHeight: 50, paddingHorizontal: 16, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, fontSize: 16, color: colors.textPrimary },
  inputRTL:   { textAlign: 'right' },
  multiline:  { minHeight: 96, textAlignVertical: 'top' },
  money:      { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  sign:       { fontSize: 18, fontWeight: '700', color: colors.textMuted },
  moneyInput: { flex: 1, minHeight: 48, fontSize: 18, color: colors.textPrimary },
  chips:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },

  save:       { backgroundColor: colors.textPrimary, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center', marginTop: 4 },
  busy:       { opacity: 0.6 },
  saveText:   { color: '#fff', fontWeight: '700', fontSize: 16 },
  remove:     { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  removeText: { fontSize: 14.5, fontWeight: '700', color: colors.accentText },
})
