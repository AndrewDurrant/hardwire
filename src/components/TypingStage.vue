<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useRunStore } from '@/stores/run'
import { useGo } from '@/composables/useGo'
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

// Keep the cursor's line in view: first line for prose, a few lines of context for code.
watch(
  () => run.pos,
  async () => {
    await nextTick()
    const el = txt.value?.children[run.pos] as HTMLElement | undefined
    if (!txt.value || !el) return
    const lh = parseFloat(getComputedStyle(txt.value).lineHeight) || 30
    txt.value.scrollTop = Math.max(0, el.offsetTop - lh * (run.code ? 4 : 1))
  },
  { flush: 'post' },
)

watch(
  () => run.round,
  () => {
    if (txt.value) txt.value.scrollTop = 0
    if (matchMedia('(pointer: fine)').matches) focus()
  },
  { flush: 'post' },
)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    run.newRound()
    return
  }
  if (run.done) {
    e.preventDefault()
    if (e.key === 'Enter') goNext()
    return
  }
  if (e.key === 'Tab') {
    e.preventDefault()
    run.typeTab()
    return
  }
  if (e.key === 'Backspace') {
    e.preventDefault()
    run.back(e.ctrlKey || e.altKey || e.metaKey)
    return
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    if (run.code) run.type('\n')
  }
}

function onBeforeInput(e: InputEvent) {
  e.preventDefault()
  if (run.done) return
  const t = e.inputType
  if (t === 'insertText' && e.data) for (const c of e.data) run.type(c)
  else if (t === 'insertLineBreak' || t === 'insertParagraph') {
    if (run.code) run.type('\n')
  } else if (t === 'deleteContentBackward') run.back(false)
  else if (t === 'deleteWordBackward') run.back(true)
}

// Fallback for IMEs and mobile keyboards that ignore preventDefault on beforeinput.
// The textarea holds one space so Backspace always has something to delete.
function onInput() {
  const el = cap.value!
  if (el.value === ' ') return
  if (el.value.length > 1 && !run.done) for (const c of el.value.slice(1)) run.type(c)
  el.value = ' '
}

function onFocus() {
  focused.value = true
  cap.value!.value = ' '
}
</script>

<template>
  <div
    ref="stage"
    class="clip-panel relative cursor-text border border-line bg-pan px-[clamp(16px,3vw,32px)] py-5.5"
    @click="focus"
  >
    <div class="absolute top-0 left-0 h-[3px] bg-c transition-[width] duration-150" :style="{ width: run.progressPct + '%' }" />
    <div ref="txt" class="txt" :class="{ code: run.code }" aria-label="Text to type">
      <span
        v-for="(ch, i) in chars"
        :key="i"
        :class="[baseCls(ch), run.marks[i], { cur: i === run.pos && !run.done, miss: i === run.flash }]"
        >{{ ch }}</span
      >
    </div>
    <textarea
      ref="cap"
      class="pointer-events-none absolute top-0 left-0 h-px w-px resize-none border-0 p-0 text-base opacity-0"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      aria-label="Typing input"
      @keydown="onKeydown"
      @beforeinput="onBeforeInput"
      @input="onInput"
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
.txt .cur {
  box-shadow: inset 2px 0 0 var(--color-c);
  background: rgb(0 240 255 / 0.13);
  animation: blink 1s step-end infinite;
}
.txt .miss {
  background: rgb(255 42 109 / 0.45);
  color: #fff;
}
@keyframes blink {
  50% {
    box-shadow: inset 2px 0 0 transparent;
  }
}
</style>
