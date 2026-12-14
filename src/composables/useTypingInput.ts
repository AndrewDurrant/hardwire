import type { Ref } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useRunStore } from '@/stores/run'

/**
 * Wires a hidden <textarea> to the run engine.
 *
 * Keystrokes are read from `beforeinput` (which carries the composed character, so dead keys,
 * IMEs and mobile keyboards work) and cancelled, so the textarea never fills up. Keys with no
 * character (Escape, Tab, Backspace, Enter) come from `keydown`. A single space stays in the
 * textarea so Backspace always has something to delete on mobile.
 */
export function useTypingInput(el: Ref<HTMLTextAreaElement | null>, opts: { onNext: () => void }) {
  const run = useRunStore()

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      run.newRound()
      return
    }
    if (run.done) {
      e.preventDefault()
      if (e.key === 'Enter') opts.onNext()
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      run.typeTab()
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      run.back(e.ctrlKey || e.altKey || e.metaKey)
    } else if (e.key === 'Enter') {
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

  /** Fallback for keyboards that ignore preventDefault on beforeinput. */
  function onInput() {
    const ta = el.value
    if (!ta || ta.value === ' ') return
    if (ta.value.length > 1 && !run.done) for (const c of ta.value.slice(1)) run.type(c)
    ta.value = ' '
  }

  function onFocus() {
    if (el.value) el.value.value = ' '
  }

  return { onKeydown, onBeforeInput, onInput, onFocus }
}

/**
 * Typing anywhere on the page (outside form fields and links) goes to the run, so you never
 * have to click into the text first. Escape restarts.
 */
export function usePageTyping(focus: () => void) {
  const run = useRunStore()
  useEventListener(document, 'keydown', (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null
    if (t?.closest?.('textarea,input,select,a,[contenteditable]')) return
    if (e.key === 'Escape') {
      focus()
      run.newRound()
      return
    }
    const plainChar = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey
    // Space on a focused button should still press the button.
    if (plainChar && !(e.key === ' ' && t?.closest('button'))) {
      e.preventDefault()
      focus()
      run.type(e.key)
    }
  })
}
