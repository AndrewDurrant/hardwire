# Hardwire

_Four on the floor, every day._

A cyberpunk touch-typing trainer. Four on the floor: eight fingers on the home row, thumbs on the space bar, practice that keeps time like a kick drum. Guided lessons row by row, adaptive practice that targets your weakest keys and slowest letter pairs, timed tests, and a code mode with Vue, TypeScript, Go and Python snippets. An on-screen keyboard shows which finger to use; the stats page tracks speed, accuracy and a miss-rate heatmap over time.

Built with Vue 3, TypeScript, Vite, Pinia and Tailwind CSS v4. Progress is stored locally in IndexedDB (via `idb`): no account, no server.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: logic, stores, components, audio, IndexedDB persistence
npm run check      # format, lint, types and tests, as CI runs them
npm run build      # type-check + static build in dist/
```

## How it's put together

| Path                            | What it does                                                              |
| ------------------------------- | ------------------------------------------------------------------------- |
| `src/data/`                     | Word lists, prose, code snippets, lessons, keyboard layout and finger map |
| `src/lib/analysis.ts`           | Per-key and bigram stats, weak-key scoring, tiers, streaks                |
| `src/lib/textgen.ts`            | Lesson, practice and test text generation                                 |
| `src/lib/recommend.ts`          | Picks the "Next up" exercise from recent runs                             |
| `src/lib/db.ts`                 | IndexedDB: a `profile` store and a `sessions` store indexed by time       |
| `src/stores/progress.ts`        | Pinia store for settings, stars, key stats and run history                |
| `src/stores/run.ts`             | Pinia store for the typing engine: one run from first key to result       |
| `src/components/`, `src/views/` | UI                                                                        |

The `lib/` functions are pure and take state as arguments, so they're unit-tested without a DOM.

## Sound

Off by default; the speaker button in the header turns it on. Everything is synthesized with the Web Audio API (no audio files) and designed for sensory comfort: soft attacks, a 5 kHz low-pass and a limiter on the output, no punishing error sounds, and per-sound controls.

- **Soft**: muted key thocks. **Melodic**: each finger plays its own note of A minor pentatonic, left hand panned left and right hand right. **Machine**: industrial ticks with a kick drum on every word, harder on every fourth (four on the floor).
- **Click track**: a metronome at your speed, two keystrokes per beat (50 wpm = 125 BPM).
- **Background**: pink or brown noise, or an experimental 10 Hz alpha binaural beat, each with an honest note about the evidence.

## Offline

Hardwire is a Progressive Web App: after the first visit it installs (browser menu → Install) and runs with no connection. `vite-plugin-pwa` generates a Workbox service worker that precaches the whole build, about 300 KB. When a new version is deployed, a small prompt offers to reload, and only between runs, never mid-typing.

## Deploying

The build uses a relative base path and hash routing, so `dist/` runs from any URL with no server rewrites. Pushing to `main` builds and deploys to GitHub Pages through `.github/workflows/deploy.yml` (set Pages → Source to "GitHub Actions" in the repo settings).

## Data

Stats → Your data exports everything as JSON and imports it back. Exports from the original Claude artifact version import too.
