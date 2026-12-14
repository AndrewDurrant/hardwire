export type Lang = 'vue' | 'ts' | 'go' | 'py'

export interface Snippet {
  n: string
  c: string
}

export const LANGS: Record<Lang, string> = { vue: 'Vue', ts: 'TypeScript', go: 'Go', py: 'Python' }

/** Go is written with 2-space indents here and converted to tabs, as gofmt would. */
const tabs = (s: string) => s.replace(/^( {2})+/gm, (m) => '\t'.repeat(m.length / 2))

export const CODE: Record<Lang, Snippet[]> = {
  vue: [
    {
      n: 'Search list',
      c: `<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{ items: string[] }>()
const query = ref('')

const filtered = computed(() =>
  props.items.filter((item) => item.toLowerCase().includes(query.value.toLowerCase()))
)
</script>

<template>
  <input v-model="query" placeholder="Search" />
  <ul>
    <li v-for="item in filtered" :key="item">{{ item }}</li>
  </ul>
</template>`,
    },
    {
      n: 'useNow composable',
      c: `import { ref, onMounted, onUnmounted } from 'vue'

export function useNow(interval = 1000) {
  const now = ref(new Date())
  let id: number | undefined

  onMounted(() => {
    id = window.setInterval(() => (now.value = new Date()), interval)
  })
  onUnmounted(() => window.clearInterval(id))

  return { now }
}`,
    },
    {
      n: 'Dialog with emits',
      c: `<script setup lang="ts">
const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ (e: 'close'): void }>()

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
</script>

<template>
  <div v-if="props.open" class="dialog" @keydown="onKey">
    <h2>{{ props.title }}</h2>
    <slot />
    <button @click="emit('close')">Close</button>
  </div>
</template>`,
    },
    {
      n: 'Watch with cleanup',
      c: `import { ref, watch } from 'vue'

const userId = ref<string | null>(null)
const profile = ref<Profile | null>(null)

watch(userId, async (id, _old, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  if (!id) return
  const res = await fetch('/api/users/' + id, { signal: controller.signal })
  profile.value = await res.json()
})`,
    },
  ],
  ts: [
    {
      n: 'Result type',
      c: `type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E }

export function parseJson<T>(raw: string): Result<T> {
  try {
    return { ok: true, value: JSON.parse(raw) as T }
  } catch (error) {
    return { ok: false, error: error as Error }
  }
}`,
    },
    {
      n: 'Debounce',
      c: `export function debounce<A extends unknown[]>(fn: (...args: A) => void, wait = 200) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: A) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), wait)
  }
}`,
    },
    {
      n: 'groupBy',
      c: `export function groupBy<T, K extends PropertyKey>(list: T[], key: (item: T) => K) {
  return list.reduce<Record<K, T[]>>((acc, item) => {
    const k = key(item)
    acc[k] = acc[k] ?? []
    acc[k].push(item)
    return acc
  }, {} as Record<K, T[]>)
}`,
    },
    {
      n: 'Type guard',
      c: `interface Track {
  id: string
  artist: string
  bpm: number
}

function isTrack(value: unknown): value is Track {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof (value as Track).bpm === 'number'
  )
}`,
    },
  ],
  go: [
    {
      n: 'Health handler',
      c: tabs(`type Status struct {
  Name string \`json:"name"\`
  Up   bool   \`json:"up"\`
}

func health(w http.ResponseWriter, r *http.Request) {
  w.Header().Set("Content-Type", "application/json")
  json.NewEncoder(w).Encode(Status{Name: "api", Up: true})
}

func main() {
  http.HandleFunc("/health", health)
  log.Fatal(http.ListenAndServe(":8080", nil))
}`),
    },
    {
      n: 'Worker pool',
      c: tabs(`func worker(jobs <-chan int, results chan<- int, wg *sync.WaitGroup) {
  defer wg.Done()
  for j := range jobs {
    results <- j * j
  }
}

func run(n int) {
  jobs := make(chan int, n)
  results := make(chan int, n)
  var wg sync.WaitGroup
  for w := 0; w < 4; w++ {
    wg.Add(1)
    go worker(jobs, results, &wg)
  }
  for i := 1; i <= n; i++ {
    jobs <- i
  }
  close(jobs)
  wg.Wait()
  close(results)
}`),
    },
    {
      n: 'Wrapped errors',
      c: tabs(`var ErrNotFound = errors.New("not found")

func (s *Store) Get(ctx context.Context, id string) (*Item, error) {
  s.mu.RLock()
  defer s.mu.RUnlock()
  item, ok := s.items[id]
  if !ok {
    return nil, fmt.Errorf("get %q: %w", id, ErrNotFound)
  }
  return item, nil
}`),
    },
    {
      n: 'Context timeout',
      c: tabs(`func fetch(ctx context.Context, url string) ([]byte, error) {
  ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
  defer cancel()
  req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
  if err != nil {
    return nil, err
  }
  res, err := http.DefaultClient.Do(req)
  if err != nil {
    return nil, err
  }
  defer res.Body.Close()
  return io.ReadAll(res.Body)
}`),
    },
  ],
  py: [
    {
      n: 'Dataclass',
      c: `from dataclasses import dataclass, field


@dataclass
class Session:
    wpm: float
    accuracy: float
    tags: list[str] = field(default_factory=list)

    @property
    def score(self) -> float:
        return self.wpm * (self.accuracy / 100) ** 2`,
    },
    {
      n: 'Word counts',
      c: `from pathlib import Path


def word_counts(path: Path) -> dict[str, int]:
    counts: dict[str, int] = {}
    with path.open() as f:
        for line in f:
            for word in line.lower().split():
                counts[word] = counts.get(word, 0) + 1
    return dict(sorted(counts.items(), key=lambda kv: kv[1], reverse=True))`,
    },
    {
      n: 'Async gather',
      c: `import asyncio


async def fetch(name: str, delay: float) -> str:
    await asyncio.sleep(delay)
    return f"{name} done"


async def main() -> None:
    results = await asyncio.gather(fetch("a", 1), fetch("b", 0.5))
    for r in results:
        print(r)


asyncio.run(main())`,
    },
    {
      n: 'Comprehensions',
      c: `def top_keys(stats: dict[str, dict[str, int]], n: int = 5) -> list[str]:
    rates = {
        key: s["miss"] / s["hits"]
        for key, s in stats.items()
        if s["hits"] >= 20
    }
    ranked = sorted(rates, key=rates.get, reverse=True)
    return [k for k in ranked[:n] if rates[k] > 0.05]`,
    },
  ],
}
