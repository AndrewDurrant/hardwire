export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th'

export const FINGER_NAME: Record<Finger, string> = {
  lp: 'left pinky',
  lr: 'left ring',
  lm: 'left middle',
  li: 'left index',
  ri: 'right index',
  rm: 'right middle',
  rr: 'right ring',
  rp: 'right pinky',
  th: 'thumb',
}

export const FINGER: Record<string, Finger> = {
  bksp: 'rp',
  tab: 'lp',
  caps: 'lp',
  enter: 'rp',
  ls: 'lp',
  rs: 'rp',
  space: 'th',
}
const columns: [string, Finger][] = [
  ['`1qaz', 'lp'],
  ['2wsx', 'lr'],
  ['3edc', 'lm'],
  ['45rtfgvb', 'li'],
  ['67yuhjnm', 'ri'],
  ['8ik,', 'rm'],
  ['9ol.', 'rr'],
  ["0p;/-=[]'\\", 'rp'],
]
for (const [keys, f] of columns) for (const c of keys) FINGER[c] = f

/** Shifted character → the unshifted key it lives on (US layout). */
export const SHIFTED: Record<string, string> = {
  '~': '`',
  '!': '1',
  '@': '2',
  '#': '3',
  $: '4',
  '%': '5',
  '^': '6',
  '&': '7',
  '*': '8',
  '(': '9',
  ')': '0',
  _: '-',
  '+': '=',
  '{': '[',
  '}': ']',
  '|': '\\',
  ':': ';',
  '"': "'",
  '<': ',',
  '>': '.',
  '?': '/',
}

export interface KeyCap {
  id: string
  label?: string
  /** flex-grow weight for wide keys */
  w?: number
}

const singles = (s: string): KeyCap[] => [...s].map((id) => ({ id }))

export const KEY_ROWS: KeyCap[][] = [
  [...singles('`1234567890-='), { id: 'bksp', label: 'back', w: 2 }],
  [{ id: 'tab', label: 'tab', w: 1.5 }, ...singles('qwertyuiop[]'), { id: '\\', label: '\\', w: 1.5 }],
  [{ id: 'caps', label: 'caps', w: 1.8 }, ...singles("asdfghjkl;'"), { id: 'enter', label: 'enter', w: 2.2 }],
  [{ id: 'ls', label: 'shift', w: 2.3 }, ...singles('zxcvbnm,./'), { id: 'rs', label: 'shift', w: 2.7 }],
  [{ id: 'space', label: 'space' }],
]

/** Which key (and whether Shift) produces a character. */
export function keyFor(ch: string): { k: string; shift: boolean } {
  if (ch === ' ') return { k: 'space', shift: false }
  if (ch === '\n') return { k: 'enter', shift: false }
  if (ch === '\t') return { k: 'tab', shift: false }
  if (SHIFTED[ch]) return { k: SHIFTED[ch], shift: true }
  if (ch >= 'A' && ch <= 'Z') return { k: ch.toLowerCase(), shift: true }
  return { k: ch, shift: false }
}

/** Key to light up, the Shift to pair with it, and a sentence naming the finger. */
export function fingerHint(ch: string) {
  const { k, shift } = keyFor(ch)
  const finger = FINGER[k] ?? 'th'
  const shiftId = finger[0] === 'l' ? 'rs' : 'ls'
  const name =
    k === 'space'
      ? 'Space'
      : k === 'enter'
        ? 'Enter'
        : k === 'tab'
          ? 'Tab'
          : ch.toUpperCase() === ch.toLowerCase()
            ? ch
            : ch.toUpperCase()
  return { key: k, shiftKey: shift ? shiftId : null, finger, name }
}
