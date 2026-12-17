import { onScopeDispose, ref } from 'vue'

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts up from 0 to `to` over `ms`, easing out so it slows as it lands.
 * Shows the final value at once under reduced motion, or where there is no animation frame.
 */
export function useCountUp(to: number, ms = 600) {
  const value = ref(to)
  if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function' || to <= 0) return value

  value.value = 0
  const start = performance.now()
  let id = requestAnimationFrame(function step(t) {
    const p = Math.min(1, (t - start) / ms)
    value.value = Math.round(to * (1 - (1 - p) ** 3))
    if (p < 1) id = requestAnimationFrame(step)
  })
  onScopeDispose(() => cancelAnimationFrame(id))
  return value
}
