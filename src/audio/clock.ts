import { getGraph } from './engine'

/**
 * Click track using the look-ahead pattern from Chris Wilson's "A Tale of Two Clocks":
 * a coarse JS timer wakes every 25 ms and schedules any beats in the next 100 ms at exact
 * AudioContext times, so the pulse stays steady even when the main thread is busy.
 */
export class ClickTrack {
  private timer: ReturnType<typeof setInterval> | undefined
  private next = 0
  private beat = 0
  private bpm = 100

  constructor(private onBeat: (time: number, accent: boolean) => void) {}

  get running() {
    return this.timer !== undefined
  }

  start(bpm: number) {
    const g = getGraph()
    if (!g) return
    this.stop()
    this.bpm = bpm
    this.beat = 0
    this.next = g.ctx.currentTime + 0.05
    this.timer = setInterval(() => this.schedule(), 25)
    this.schedule()
  }

  setBpm(bpm: number) {
    this.bpm = bpm
  }

  stop() {
    clearInterval(this.timer)
    this.timer = undefined
  }

  private schedule() {
    const g = getGraph()
    if (!g) return this.stop()
    while (this.next < g.ctx.currentTime + 0.1) {
      this.onBeat(this.next, this.beat % 4 === 0)
      this.beat++
      this.next += 60 / this.bpm
    }
  }
}
