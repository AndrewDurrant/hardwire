import type { Mode, Settings } from '@/types'

/** A row of toggle chips bound to one setting, typed so values match that setting. */
export type OptionGroup = {
  [K in keyof Settings]: { key: K; label: string; values: [Settings[K], string][] }
}[keyof Settings]

export const MODE_OPTIONS: Record<Mode, OptionGroup[]> = {
  learn: [
    {
      key: 'lStrict',
      label: 'Mistakes',
      values: [
        [1, 'Must fix'],
        [0, 'Can fix'],
      ],
    },
  ],
  practice: [
    {
      key: 'prFocus',
      label: 'Focus',
      values: [
        ['weak', 'Weak keys'],
        ['all', 'Even mix'],
      ],
    },
    {
      key: 'prExt',
      label: 'Extras',
      values: [
        ['auto', 'By level'],
        ['none', 'Letters'],
        ['caps', 'Capitals'],
        ['all', 'Caps + punctuation'],
      ],
    },
    {
      key: 'prLen',
      label: 'Length',
      values: [
        [25, '25 words'],
        [50, '50 words'],
      ],
    },
    {
      key: 'prStrict',
      label: 'Mistakes',
      values: [
        [0, 'Can fix'],
        [1, 'Must fix'],
      ],
    },
  ],
  test: [
    {
      key: 'tDur',
      label: 'Time',
      values: [
        [15, '15s'],
        [30, '30s'],
        [60, '60s'],
        [120, '2m'],
      ],
    },
    {
      key: 'tSrc',
      label: 'Text',
      values: [
        ['words', 'Common words'],
        ['prose', 'Prose'],
      ],
    },
    {
      key: 'tExt',
      label: 'Extras',
      values: [
        ['none', 'None'],
        ['caps', 'Capitals'],
        ['all', 'Caps + punctuation'],
      ],
    },
  ],
  code: [
    {
      key: 'lang',
      label: 'Language',
      values: [
        ['vue', 'Vue'],
        ['ts', 'TypeScript'],
        ['go', 'Go'],
        ['py', 'Python'],
      ],
    },
    {
      key: 'indent',
      label: 'Indentation',
      values: [
        [1, 'Auto-skip'],
        [0, 'Type it'],
      ],
    },
    {
      key: 'cStrict',
      label: 'Mistakes',
      values: [
        [0, 'Can fix'],
        [1, 'Must fix'],
      ],
    },
  ],
}

export const KEYBOARD_OPTION: OptionGroup = {
  key: 'kb',
  label: 'Keyboard',
  values: [
    [1, 'Show'],
    [0, 'Hide'],
  ],
}

/** Settings that only change presentation; changing them shouldn't restart the run. */
export const DISPLAY_ONLY: ReadonlySet<keyof Settings> = new Set<keyof Settings>(['kb'])

export const SOUND_OPTIONS: OptionGroup[] = [
  {
    key: 'sStyle',
    label: 'Sound',
    values: [
      ['soft', 'Soft'],
      ['melodic', 'Melodic'],
      ['machine', 'Machine'],
    ],
  },
  {
    key: 'accent',
    label: 'Word accent',
    values: [
      [1, 'On'],
      [0, 'Off'],
    ],
  },
  {
    key: 'missSnd',
    label: 'Mistake sound',
    values: [
      [1, 'On'],
      [0, 'Off'],
    ],
  },
  {
    key: 'cdTick',
    label: 'Countdown',
    values: [
      [1, 'On'],
      [0, 'Off'],
    ],
  },
  {
    key: 'click',
    label: 'Click track',
    values: [
      [0, 'Off'],
      [1, 'On'],
    ],
  },
  {
    key: 'clickAdj',
    label: 'Tempo',
    values: [
      [0.9, '−10%'],
      [1, 'Match'],
      [1.1, '+10%'],
    ],
  },
  {
    key: 'amb',
    label: 'Background',
    values: [
      ['off', 'Off'],
      ['pink', 'Pink noise'],
      ['brown', 'Brown noise'],
      ['alpha', 'Alpha binaural'],
    ],
  },
]

/** Honest one-liners shown under the background choice. */
export const AMBIENT_NOTES: Record<'pink' | 'brown' | 'alpha', string> = {
  pink: 'Pink noise. In studies it gave a small attention boost to some people with ADHD and a small dip to others. Try it and see.',
  brown: 'Brown noise. Deeper and softer than pink, and popular for focus, but not yet studied.',
  alpha:
    'Experimental: a 10 Hz binaural beat (200 Hz left, 210 Hz right). Needs headphones. Evidence that it changes brainwaves is mixed.',
}
