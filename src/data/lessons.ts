export type LessonExtra = 'caps' | 'punc' | 'num' | 'sym'

export interface Lesson {
  /** Keys introduced (letters), or a label for special lessons. */
  k: string
  n: string
  tip: string
  x?: LessonExtra
}

export const LESSONS: readonly Lesson[] = [
  {
    k: 'fj',
    n: 'Index anchors',
    tip: 'Rest your index fingers on F and J. Feel the small bumps: they are how you find home without looking.',
  },
  {
    k: 'dk',
    n: 'Middle fingers',
    tip: 'Middle fingers sit on D and K. Keep all four fingers of each hand curved and resting on the home row.',
  },
  {
    k: 'sl',
    n: 'Ring fingers',
    tip: 'Ring fingers on S and L. Only the finger that types should move; the others stay anchored.',
  },
  {
    k: 'a;',
    n: 'Pinkies',
    tip: 'Pinkies on A and the semicolon. They are the weakest fingers, so go slow and keep them relaxed.',
  },
  {
    k: 'gh',
    n: 'Index stretch',
    tip: 'G and H belong to the index fingers. Slide sideways, tap, and return to F and J.',
  },
  { k: 'ei', n: 'Top row: E I', tip: 'Middle fingers reach up to E and I. Reach, tap, come home.' },
  { k: 'ru', n: 'Top row: R U', tip: 'Index fingers reach up to R and U.' },
  {
    k: 'ty',
    n: 'Top row: T Y',
    tip: 'T and Y are diagonal stretches for the index fingers. They are common letters, so this one pays off fast.',
  },
  { k: 'wo', n: 'Top row: W O', tip: 'Ring fingers reach up to W and O.' },
  {
    k: 'qp',
    n: 'Top row: Q P',
    tip: 'Pinkies reach up to Q and P. Keep your wrists still and let the finger do the work.',
  },
  { k: 'vm', n: 'Bottom row: V M', tip: 'Index fingers curl down to V and M.' },
  { k: 'c,', n: 'Bottom row: C ,', tip: 'Middle fingers curl down to C and the comma.' },
  { k: 'bn', n: 'Bottom row: B N', tip: 'B is a long reach for the left index; N is a short one for the right index.' },
  { k: 'x.', n: 'Bottom row: X .', tip: 'Ring fingers curl down to X and the period.' },
  { k: 'z/', n: 'Bottom row: Z /', tip: 'Pinkies curl down to Z and the slash. That completes every letter.' },
  {
    k: '⇧',
    n: 'Capitals',
    tip: 'Press Shift with the opposite hand from the letter: right Shift for A, left Shift for J.',
    x: 'caps',
  },
  {
    k: '\'"?!:-',
    n: 'Punctuation',
    tip: 'Apostrophe and quotes are right pinky keys. Question and exclamation marks need Shift on the other hand.',
    x: 'punc',
  },
  {
    k: '0-9',
    n: 'Number row',
    tip: 'Each finger reaches straight up from home: A to 1, S to 2, D to 3, F to 4 and 5, J to 6 and 7, K to 8, L to 9, semicolon to 0.',
    x: 'num',
  },
  {
    k: '(){}[]<>=',
    n: 'Code symbols',
    tip: 'Brackets live under the right pinky. Parentheses are Shift with 9 and 0; braces are Shift with [ and ].',
    x: 'sym',
  },
]

/** Words-per-minute needed to pass lesson i. */
export const lessonTarget = (i: number) => Math.min(30, 10 + i)

/** Display label for a lesson card: letter lessons get spaced capitals. */
export const lessonLabel = (l: Lesson) => (l.x ? l.k : [...l.k].join(' ').toUpperCase())
