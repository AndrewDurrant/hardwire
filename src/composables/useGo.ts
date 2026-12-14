import { useRoute, useRouter } from 'vue-router'
import type { Action } from '@/lib/recommend'
import { useProgressStore } from '@/stores/progress'
import { useRunStore } from '@/stores/run'

/** Carry out a recommended action: apply its settings, then open (or restart) its mode. */
export function useGo() {
  const router = useRouter()
  const route = useRoute()
  const progress = useProgressStore()
  const run = useRunStore()
  return (a: Action) => {
    if (a.settings) progress.setSettings(a.settings)
    if (a.lesson != null) {
      progress.profile.cur = a.lesson
      progress.saveProfile()
    }
    const path = '/' + a.mode
    if (route.path === path) run.newRound(a.mode)
    else router.push(path)
  }
}
