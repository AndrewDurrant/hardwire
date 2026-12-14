<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { Session } from '@/types'
import { avg } from '@/lib/util'
import { MODE_COLOR } from './modeColors'

const props = defineProps<{ sessions: Session[] }>()
const svg = useTemplateRef<SVGSVGElement>('svg')
const { width } = useElementSize(svg)

const H = 240
const pl = 34
const pr = 10
const pt = 10
const pb = 24

const chart = computed(() => {
  const W = width.value
  const d = props.sessions.slice(-60)
  if (!W || !d.length) return null
  const mx = Math.max(20, Math.ceil(Math.max(...d.map((s) => s.wpm)) / 10) * 10)
  const x = (i: number) => pl + (d.length === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (d.length - 1))
  const y = (v: number) => pt + (1 - v / mx) * (H - pt - pb)
  const grid: { v: number; y: number }[] = []
  for (let v = 0; v <= mx; v += mx > 60 ? 20 : 10) grid.push({ v, y: y(v) })
  const rolling = d.map((_, i) => avg(d.slice(Math.max(0, i - 4), i + 1).map((q) => q.wpm)))
  const path = rolling.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join('')
  const dots = d.map((s, i) => ({
    id: s.id,
    cx: x(i),
    cy: y(s.wpm),
    fill: MODE_COLOR[s.m],
    title: `${s.wpm} wpm, ${s.acc}%`,
  }))
  return { W, grid, path, dots }
})
</script>

<template>
  <svg
    ref="svg"
    class="block h-60 w-full"
    role="img"
    aria-label="Words per minute for each run, with a five-run average line"
    :viewBox="chart ? `0 0 ${chart.W} ${H}` : undefined"
  >
    <template v-if="chart">
      <g v-for="g in chart.grid" :key="g.v">
        <line :x1="pl" :x2="chart.W - pr" :y1="g.y" :y2="g.y" stroke="var(--color-line)" />
        <text :x="pl - 6" :y="g.y + 4" text-anchor="end" fill="var(--color-mute)" font-size="12">{{ g.v }}</text>
      </g>
      <path :d="chart.path" fill="none" stroke="var(--color-ink)" stroke-width="2.5" />
      <circle v-for="p in chart.dots" :key="p.id" :cx="p.cx" :cy="p.cy" r="4.5" :fill="p.fill">
        <title>{{ p.title }}</title>
      </circle>
      <text :x="pl" :y="H - 6" fill="var(--color-mute)" font-size="12">older</text>
      <text :x="chart.W - pr" :y="H - 6" text-anchor="end" fill="var(--color-mute)" font-size="12">latest</text>
    </template>
  </svg>
</template>
