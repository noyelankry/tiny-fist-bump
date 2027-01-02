import { StyleSheet, View } from 'react-native'
import type { Summary } from '../lib/babyBudget'
import { colors } from '../lib/theme'

/** Bought, still to buy, and what's left of the budget. */
export function BudgetBar({ sum, amount }: { sum: Summary; amount: number | null }) {
  const whole = Math.max(amount ?? 0, sum.total) || 1
  const over = amount !== null && sum.total > amount
  return (
    <View style={styles.track} accessible={false}>
      <View style={{ width: `${(sum.bought / whole) * 100}%`, backgroundColor: colors.scheduledDot }} />
      <View style={{ width: `${(sum.toBuy / whole) * 100}%`, backgroundColor: over ? colors.primary : colors.sageDeep }} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 10, borderRadius: 5, backgroundColor: colors.card, flexDirection: 'row', overflow: 'hidden' },
})
