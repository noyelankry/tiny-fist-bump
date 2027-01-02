import { StyleSheet, TouchableOpacity } from 'react-native'
import { colors, radius } from '../lib/theme'
import { Text } from './Text'

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[styles.chip, on && styles.chipOn]} activeOpacity={0.7} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label}>
      <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  chip:   { minHeight: 42, justifyContent: 'center', paddingHorizontal: 15, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.sage, borderColor: colors.sageDeep },
  text:   { fontSize: 14, color: colors.textPrimary },
  textOn: { fontWeight: '700', color: colors.scheduledDot },
})
