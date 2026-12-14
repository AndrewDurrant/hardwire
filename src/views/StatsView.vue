<script setup lang="ts">
import { computed, ref } from 'vue'
import { useProgressStore } from '@/stores/progress'
import { useGo } from '@/composables/useGo'
import { LESSONS } from '@/data/lessons'
import { LANGS, type Lang } from '@/data/code'
import { TIERS, keyInfo, slowBigrams, streak } from '@/lib/analysis'
import { avg, fmtTime, round1 } from '@/lib/util'
import type { Session } from '@/types'
import KeyboardView from '@/components/KeyboardView.vue'
import SpeedChart from '@/components/SpeedChart.vue'
import BarList from '@/components/BarList.vue'
import { MODE_COLOR } from '@/components/modeColors'

const progress = useProgressStore()
const go = useGo()
const S = computed(() => progress.sessions)

const summary = computed(() => {
  const s = S.value
  const last = s.slice(-10)
  const first = s.slice(0, 5)
  const aw = Math.round(avg(last.map((x) => x.wpm)))
  const ki = keyInfo(progress.profile.keys).filter((k) => k.c !== ' ')
  return {
    aw,
    aa: round1(avg(last.map((x) => x.acc))),
    gain: Math.round(aw - avg(first.map((x) => x.wpm))),
    best: Math.max(0, ...s.filter((x) => x.m === 'test').map((x) => x.wpm)),
    mins: Math.round(s.reduce((a, x) => a + x.dur, 0) / 60),
    streak: streak(s),
    passed: Object.values(progress.profile.lessons).filter((x) => x >= 1).length,
    hard: [...ki]
      .sort((a, b) => b.miss - a.miss)
      .slice(0, 8)
      .filter((k) => k.miss > 0)
      .map((k) => ({ c: k.c, v: k.miss * 100 })),
    slow: ki
      .filter((k) => k.ms)
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 8)
      .map((k) => ({ c: k.c, v: k.ms })),
    pairs: slowBigrams(progress.profile.bi, 8).map((b) => ({ c: b.k, v: b.ms })),
  }
})

const recent = computed(() => S.value.slice(-15).reverse())
const detail = (s: Session) =>
  s.m === 'learn' ? (LESSONS[+s.sub.slice(1)]?.n ?? '') : s.m === 'code' ? (LANGS[s.sub as Lang] ?? s.sub) : s.sub
const when = (t: number) =>
  new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// Data card
const msg = ref('')
const pasted = ref('')
const armed = ref(false)
const json = () => JSON.stringify(progress.exportData())

async function copyExport() {
  try {
    await navigator.clipboard.writeText(json())
    msg.value = 'Copied to clipboard.'
  } catch {
    pasted.value = json()
    msg.value = 'Clipboard blocked; the export is in the box below.'
  }
}
function downloadExport() {
  const url = URL.createObjectURL(new Blob([json()], { type: 'application/json' }))
  const a = Object.assign(document.createElement('a'), {
    href: url,
    download: `hardwire-${new Date().toISOString().slice(0, 10)}.json`,
  })
  a.click()
  URL.revokeObjectURL(url)
}
function importPasted() {
  try {
    const n = progress.importData(JSON.parse(pasted.value))
    msg.value = `Imported ${n} new run${n === 1 ? '' : 's'}.`
    pasted.value = ''
  } catch {
    msg.value = 'That does not look like an export from this app.'
  }
}
async function onReset() {
  if (!armed.value) {
    armed.value = true
    return
  }
  await progress.reset()
  armed.value = false
  msg.value = 'Progress erased.'
}
</script>

<template>
  <main class="wrap pt-5.5 pb-9">
    <template v-if="!S.length">
      <h2 class="mb-1.5 text-[clamp(26px,3.6vw,40px)] leading-tight font-bold">No runs yet</h2>
      <p class="mb-5 text-mute">
        Finish one run and this page fills in: speed over time, accuracy, a heatmap of the keys you miss, and your
        slowest letter pairs.
      </p>
      <button class="btn btn-pri mb-6" @click="go(progress.recommendation.action)">Start the calibration run</button>
    </template>

    <template v-else>
      <h2 class="mb-1.5 text-[clamp(26px,3.6vw,40px)] leading-tight font-bold">
        Averaging {{ summary.aw }} wpm at {{ summary.aa }}%<template v-if="S.length >= 10 && summary.gain">
          · {{ summary.gain > 0 ? 'up' : 'down' }} {{ Math.abs(summary.gain) }} since you started</template
        >
      </h2>
      <p class="mb-5 text-mute">Last 10 runs. {{ TIERS[progress.tier][1] }} tier.</p>

      <div class="mb-6 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2.5">
        <div
          v-for="[v, label, hi] in [
            [summary.best || '–', 'best test wpm', true],
            [summary.aa + '%', 'recent accuracy'],
            [S.length, 'runs'],
            [summary.mins, 'minutes typed'],
            [summary.streak, 'day streak'],
            [`${summary.passed}/${LESSONS.length}`, 'lessons passed'],
          ]"
          :key="String(label)"
          class="border border-line bg-pan px-4 py-3.5"
        >
          <b class="block text-[34px] leading-none font-bold tabular-nums" :class="hi ? 'text-y' : 'text-ink'">{{
            v
          }}</b>
          <span class="text-sm text-mute">{{ label }}</span>
        </div>
      </div>

      <div class="card">
        <h3>Speed per run</h3>
        <SpeedChart :sessions="S" />
        <div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-mute">
          <span v-for="(c, m) in MODE_COLOR" :key="m">
            <i class="mr-2 inline-block size-2.5" :style="{ background: c }" />{{ m[0].toUpperCase() + m.slice(1) }}
          </span>
          <span><i class="mr-2 inline-block h-[3px] w-2.5 bg-ink align-middle" />5-run average</span>
        </div>
      </div>

      <div class="card">
        <h3>Where your mistakes land</h3>
        <p class="mb-3 text-mute">Brighter pink means a higher miss rate on that key.</p>
        <KeyboardView :heat="progress.profile.keys" />
      </div>

      <div class="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3.5">
        <div class="card !m-0">
          <h3>Hardest keys</h3>
          <BarList :items="summary.hard" color="var(--color-m)" :format="(v) => round1(v) + '%'" />
        </div>
        <div class="card !m-0">
          <h3>Slowest keys</h3>
          <BarList :items="summary.slow" color="var(--color-c)" :format="(v) => Math.round(v) + ' ms'" />
        </div>
        <div class="card !m-0">
          <h3>Slowest letter pairs</h3>
          <BarList :items="summary.pairs" color="var(--color-v)" :format="(v) => Math.round(v) + ' ms'" />
        </div>
      </div>

      <div class="card mt-3.5">
        <h3>Recent runs</h3>
        <div class="overflow-x-auto">
          <table class="stack w-full border-collapse text-[15px]">
            <thead>
              <tr>
                <th v-for="h in ['When', 'Mode', 'Detail', 'WPM', 'Accuracy', 'Time']" :key="h">{{ h }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in recent" :key="s.id">
                <td data-l="When">{{ when(s.t) }}</td>
                <td data-l="Mode">
                  <i class="mr-2 inline-block size-2.5" :style="{ background: MODE_COLOR[s.m] }" />{{ s.m }}
                </td>
                <td data-l="Detail">{{ detail(s) }}</td>
                <td data-l="WPM" class="tabular-nums">{{ s.wpm }}</td>
                <td data-l="Accuracy" class="tabular-nums">{{ s.acc }}%</td>
                <td data-l="Time" class="tabular-nums">{{ fmtTime(s.dur) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>

    <div class="card">
      <h3>Your data</h3>
      <p class="mb-3 text-mute">
        Everything lives in this browser's IndexedDB. Export it as JSON any time, or paste an export back in (exports
        from the original Claude artifact work too).
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <button class="btn" @click="copyExport">Copy export</button>
        <button class="btn" @click="downloadExport">Download .json</button>
        <button class="btn" :disabled="!pasted.trim()" @click="importPasted">Import pasted JSON</button>
        <button class="btn" @click="onReset" @blur="armed = false">
          {{ armed ? 'Click again to erase everything' : 'Reset progress' }}
        </button>
        <span class="text-[15px] text-c" role="status">{{ msg }}</span>
        <textarea
          v-model="pasted"
          class="min-h-28 w-full border border-line bg-bg p-2.5 font-mono text-sm leading-snug text-ink"
          placeholder="Paste an export here, then Import"
          aria-label="Import data"
        />
      </div>
    </div>
  </main>
</template>

<style scoped>
th,
td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid var(--color-line);
}
th {
  color: var(--color-mute);
  font-weight: 500;
}
@media (max-width: 600px) {
  table {
    font-size: 13px;
  }
  .stack thead {
    display: none;
  }
  .stack tr {
    display: grid;
    padding-block: 10px;
  }
  .stack td {
    display: flow-root;
    border: 0;
    padding: 3px 0 3px 8em;
  }
  .stack td::before {
    content: attr(data-l);
    float: left;
    width: 7.5em;
    margin-left: -8em;
    color: var(--color-mute);
  }
  .stack td:empty {
    display: none;
  }
}
</style>
