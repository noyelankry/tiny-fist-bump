// What the hospital bag and the baby list screens share: loading, the other phone's changes, and who is looking.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo, LayoutAnimation } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { currentRole, lastSeenRole } from './carePlan'
import type { ChecklistStore } from './checklist'
import { lastSeenCravingPartner, loadCravingPartner } from './cravings'
import { subscribeToTable } from './supabase'

/** How long a ticked item stays in place, so a slip of the finger is easy to take back. */
const SETTLE_MS = 900

export function useChecklist<Item>(store: ChecklistStore<Item>) {
  const items = useSyncExternalStore(store.subscribe, store.lastSeen, store.lastSeen)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useFocusEffect(useCallback(() => {
    const load = () => { store.load().then(() => setFailed(false), () => setFailed(true)) }
    load()
    return subscribeToTable(store.table, load)
  }, [attempt, store]))

  const retry = () => { setFailed(false); setAttempt(n => n + 1) }
  return { items, failed, retry, change: store.change }
}

export function useSettling() {
  const [settling, setSettling] = useState<string[]>([])
  const still = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => { still.current = reduced })
    return () => timers.current.forEach(clearTimeout)
  }, [])

  const glide = () => { if (!still.current) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut) }
  function settle(id: string) {
    setSettling(now => [...now, id])
    timers.current.push(setTimeout(() => { glide(); setSettling(now => now.filter(other => other !== id)) }, SETTLE_MS))
  }
  return { settling, settle, glide }
}

export function useWho() {
  const [isPartner, setIsPartner] = useState(() => lastSeenRole() === 'partner')
  const [partnerName, setPartnerName] = useState(() => lastSeenCravingPartner()?.name ?? '')
  useFocusEffect(useCallback(() => {
    currentRole().then(role => {
      setIsPartner(role === 'partner')
      if (role !== 'partner') loadCravingPartner().then(p => setPartnerName(p.name))
    })
  }, []))
  return { isPartner, partnerName }
}
