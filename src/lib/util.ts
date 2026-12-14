export const rnd = (n: number) => Math.floor(Math.random() * n)
export const pick = <T>(a: readonly T[]): T => a[rnd(a.length)]
export const avg = (a: readonly number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
export const round1 = (x: number) => Math.round(x * 10) / 10
export const capitalize = (w: string) => w.charAt(0).toUpperCase() + w.slice(1)
export const fmtTime = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

/** Local calendar day key, for streaks. */
export const dayKey = (t: number | Date) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
