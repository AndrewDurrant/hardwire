<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, useTemplateRef, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import { useRunStore } from '@/stores/run'
import { useGo } from '@/composables/useGo'
import { useTypingInput } from '@/composables/useTypingInput'
import ResultsPanel from './ResultsPanel.vue'

const run = useRunStore()
const go = useGo()

const stage = useTemplateRef<HTMLDivElement>('stage')
const txt = useTemplateRef<HTMLDivElement>('txt')
const cap = useTemplateRef<HTMLTextAreaElement>('cap')
const focused = ref(false)

const chars = computed(() => run.target.split(''))
const baseCls = (ch: string) => (ch === '\n' ? 'nl' : ch === ' ' ? 'sp' : '')

function focus() {
  cap.value?.focus()
}
defineExpose({ focus, el: stage })

function goNext() {
  if (run.nextUp) go(run.nextUp.action)
}

/**
 * One caret that glides from letter to letter. It only moves with transform (no layout work).
 * It glides at most 80 ms, and faster when keys come faster, so it never trails your typing.
 * A move to another line snaps: a long diagonal sweep would pull the eye away from the text.
 */
const GLIDE_MS = 80
const caret = reactive({ x: 0, y: 0, w: 0, h: 0, ms: 0, ready: false })
const idle = ref(true)
let lastMove = 0
let idleTimer: ReturnType<typeof setTimeout> | undefined

function charAt(i: number) {
  return i < chars.value.length ? (txt.value?.children[i] as HTMLElement | undefined) : undefined
}

function place(snap: boolean) {
  const el = charAt(run.pos)
  if (!el) return
  const t = performance.now()
  const sameLine = el.offsetTop === caret.y
  caret.ms = snap || !sameLine || !caret.ready ? 0 : Math.min(GLIDE_MS, Math.max(0, (t - lastMove) * 0.7))
  caret.x = el.offsetLeft
  caret.y = el.offsetTop
  caret.w = el.offsetWidth
  caret.h = el.offsetHeight
  caret.ready = true
  lastMove = t
  // solid while typing, blinking once you pause
  idle.value = false
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => (idle.value = true), 600)
}

// Keep the cursor's line in view (first line for prose, a few lines of context for code), then move the caret.
watch(
  () => run.pos,
  async () => {
    await nextTick()
    const el = charAt(run.pos)
    if (!txt.value || !el) return
    const lh = parseFloat(getComputedStyle(txt.value).lineHeight) || 30
    txt.value.scrollTop = Math.max(0, el.offsetTop - lh * (run.code ? 4 : 1))
    place(false)
  },
  { flush: 'post' },
)

watch(
  () => run.round,
  () => {
    if (txt.value) txt.value.scrollTop = 0
    place(true)
    if (matchMedia('(pointer: fine)').matches) focus()
  },
  { flush: 'post', immediate: true },
)

// Text reflows when the window resizes or the web font arrives: re-measure without gliding.
useResizeObserver(txt, () => place(true))
void document.fonts?.ready.then(() => place(true))
onBeforeUnmount(() => clearTimeout(idleTimer))

const input = useTypingInput(cap, { onNext: goNext })
function onFocus() {
  focused.value = true
  input.onFocus()
}
</script>

<template>
  <!-- Clicking anywhere on the panel focuses the textarea; keyboard users reach the textarea directly. -->
  <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
  <div
    ref="stage"
    class="clip-panel relative cursor-text border border-line bg-pan px-[clamp(16px,3vw,32px)] py-5.5"
    @click="focus"
  >
    <div
      class="absolute top-0 left-0 h-[3px] w-full origin-left bg-c transition-transform duration-150"
      :style="{ transform: `scaleX(${run.progressPct / 100})` }"
    />
    <div ref="txt" class="txt" :class="{ code: run.code }" aria-label="Text to type">
      <span
        v-for="(ch, i) in chars"
        :key="i"
        :class="[baseCls(ch), run.marks[i], { cur: i === run.pos && !run.done, miss: i === run.flash }]"
        >{{ ch }}</span
      >
      <div
        v-show="caret.ready && !run.done"
        class="caret"
        :class="{ idle }"
        aria-hidden="true"
        :style="{
          width: caret.w + 'px',
          height: caret.h + 'px',
          transform: `translate3d(${caret.x}px, ${caret.y}px, 0)`,
          transitionDuration: caret.ms + 'ms',
        }"
      />
    </div>
    <textarea
      ref="cap"
      class="pointer-events-none absolute top-0 left-0 h-px w-px resize-none border-0 p-0 text-base opacity-0"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      aria-label="Typing input"
      @keydown="input.onKeydown"
      @beforeinput="input.onBeforeInput"
      @input="input.onInput"
      @focus="onFocus"
      @blur="focused = false"
    />
    <div
      v-if="!focused && !run.done"
      class="absolute inset-0 flex items-center justify-center bg-bg/72 p-4 text-center text-lg font-semibold text-c"
    >
      Click here or just start typing
    </div>
    <ResultsPanel
      v-if="run.done && run.result"
      :s="run.result"
      :verdict="run.verdict"
      :kept="run.kept"
      :next="run.nextUp"
      @again="run.newRound()"
      @next="goNext"
    />
  </div>
</template>

<style scoped>
.txt {
  position: relative;
  font: 400 clamp(19px, 2.6vw, 26px) / 1.75 var(--font-mono);
  height: calc(3 * 1.75em);
  overflow: hidden;
  white-space: pre-wrap;
  overflow-wrap: break-word;
  color: var(--color-dim);
  tab-size: 4;
  /* show every character as typed: no => or != ligatures */
  font-variant-ligatures: none;
}
.txt.code {
  font-size: clamp(14px, 1.7vw, 17px);
  line-height: 1.65;
  height: calc(11 * 1.65em);
}
.txt span {
  transition: color 0.05s;
}
.txt .ok {
  color: var(--color-ink);
}
.txt .au {
  color: var(--color-dim);
}
.txt .bad {
  color: var(--color-m);
  text-decoration: underline 2px;
}
.txt .bad.sp {
  background: rgb(255 42 109 / 0.35);
  text-decoration: none;
}
.txt .nl::before {
  content: '↵';
  color: var(--color-dim);
  opacity: 0.6;
}
.txt .nl.ok::before {
  color: var(--color-mute);
}
.txt .nl.bad::before {
  color: var(--color-m);
  opacity: 1;
}
.caret {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  background: rgb(0 240 255 / 0.13);
  transition-property: transform;
  /* ease-out: starts fast, settles gently */
  transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
  will-change: transform;
}
.caret::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 2px;
  background: var(--color-c);
}
.caret.idle::before {
  animation: blink 1s step-end infinite;
}
.txt .miss {
  background: rgb(255 42 109 / 0.45);
  color: #fff;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
</style>
