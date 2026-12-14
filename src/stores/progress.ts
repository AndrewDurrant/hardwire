import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { DEFAULT_SETTINGS, emptyProfile, type Profile, type Session, type Settings, type Stroke } from '@/types'
import { CODE, type Lang } from '@/data/code'
import * as db from '@/lib/db'
import { recommend } from '@/lib/recommend'
import { mergeLog, recentWpm, tierIdx } from '@/lib/analysis'
import { nextSnippetIndex } from '@/lib/textgen'

export interface ExportData {
  P: Profile
  S: Session[]
}

/**
 * Long-lived progress: settings, lesson stars, key stats and the run history, kept in IndexedDB.
 * `profile` and `sessions` are exposed for reading; every change goes through an action below,
 * so each one is persisted and shows up as a named action in Vue devtools.
 */
export const useProgressStore = defineStore('progress', () => {
  const profile = reactive<Profile>(emptyProfile())
  const sessions = ref<Session[]>([])
  const loaded = ref(false)
  const storage = ref<'idb' | 'memory'>('idb')

  const settings = computed(() => profile.set)
  const recommendation = computed(() => recommend(profile, sessions.value))
  const tier = computed(() => tierIdx(sessions.value))
  const recent = computed(() => recentWpm(sessions.value))

  function replaceProfile(p: Partial<Profile>) {
    Object.assign(profile, emptyProfile(), p, { set: { ...DEFAULT_SETTINGS, ...(p.set ?? {}) } })
  }

  const write = (fn: () => Promise<unknown>) => {
    if (storage.value === 'idb') fn().catch(() => (storage.value = 'memory'))
  }
  const persistProfile = () => write(() => db.saveProfile(profile))

  async function load() {
    try {
      const data = await db.loadAll()
      if (data.profile) replaceProfile(data.profile)
      sessions.value = data.sessions
    } catch {
      // Private mode or blocked storage: keep working, just don't persist.
      storage.value = 'memory'
    }
    loaded.value = true
  }

  function setSettings(over: Partial<Settings>) {
    Object.assign(profile.set, over)
    persistProfile()
  }

  /** Pin a lesson, or pass null to follow the path again. */
  function pickLesson(i: number | null) {
    profile.cur = i
    persistProfile()
  }

  /** Advance to the next snippet for a language and return it. */
  function takeSnippet(lang: Lang) {
    const i = nextSnippetIndex(lang, profile.ci[lang])
    profile.ci[lang] = i
    persistProfile()
    return { ...CODE[lang][i], lang }
  }

  /** Keep a lesson's best star count; a pass also unpins the lesson. */
  function completeLesson(i: number, stars: number) {
    if (stars > (profile.lessons[i] ?? 0)) profile.lessons[i] = stars
    if (stars && profile.cur === i) profile.cur = null
    persistProfile()
  }

  /** Store a finished run and fold its keystrokes into the key and bigram stats. */
  function recordRun(s: Session, log: readonly Stroke[]) {
    mergeLog(profile, log)
    sessions.value.push(s)
    write(() => db.putSessions([s]))
    persistProfile()
  }

  function exportData(): ExportData {
    return JSON.parse(JSON.stringify({ P: profile, S: sessions.value })) as ExportData
  }

  /** Merge an export (from this app or the original artifact). Returns how many runs were new. */
  function importData(raw: unknown): number {
    const o = raw as Partial<ExportData> | null
    if (!o || typeof o !== 'object' || !o.P || !Array.isArray(o.S)) throw new Error('Not an export')
    const rp = o.P
    for (const [i, st] of Object.entries(rp.lessons ?? {}))
      profile.lessons[+i] = Math.max(profile.lessons[+i] ?? 0, +st)
    const total = (x: Record<string, { n?: number; h?: number }> = {}) =>
      Object.values(x).reduce((a, s) => a + (s.n || s.h || 0), 0)
    if (total(rp.keys) > total(profile.keys)) {
      profile.keys = rp.keys ?? {}
      profile.bi = rp.bi ?? {}
    }
    profile.ci = { ...(rp.ci ?? {}), ...profile.ci }
    const have = new Set(sessions.value.map((s) => s.id))
    const added = o.S.filter((s): s is Session => !!s && typeof s.id === 'string' && !have.has(s.id))
    sessions.value = [...sessions.value, ...added].sort((a, b) => a.t - b.t)
    write(() => db.putSessions(added))
    persistProfile()
    return added.length
  }

  /** Erase stars, stats and runs; settings stay. */
  async function reset() {
    replaceProfile({ set: { ...profile.set } })
    sessions.value = []
    if (storage.value === 'idb') {
      await db.clearAll()
      await db.saveProfile(profile)
    }
  }

  return {
    profile,
    sessions,
    loaded,
    storage,
    settings,
    recommendation,
    tier,
    recent,
    load,
    setSettings,
    pickLesson,
    takeSnippet,
    completeLesson,
    recordRun,
    exportData,
    importData,
    reset,
  }
})
