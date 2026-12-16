import { useSyncExternalStore } from 'react'

const query = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : undefined
function subscribe(refresh: () => void) {
  query?.addEventListener('change', refresh)
  return () => query?.removeEventListener('change', refresh)
}
const snapshot = () => query?.matches ?? false
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, snapshot, () => true)
}
