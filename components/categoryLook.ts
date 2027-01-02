import type { Category } from '../lib/babyItems'
import { colors } from '../lib/theme'
import type { PenIconName } from './PenIcon'

export const CATEGORY_LOOK: Record<Category, { icon: PenIconName; color: string }> = {
  sleep: { icon: 'moon', color: colors.lavender },
  room: { icon: 'lamp', color: colors.cream },
  out: { icon: 'stroller', color: colors.peach },
  clothes: { icon: 'onesie', color: colors.lavender },
  diapers: { icon: 'diaper', color: colors.cream },
  feeding: { icon: 'bottle', color: colors.peach },
  care: { icon: 'bath', color: colors.sage },
  play: { icon: 'rattle', color: colors.lavender },
  home: { icon: 'home', color: colors.cream },
  own: { icon: 'heart', color: colors.peach },
}
