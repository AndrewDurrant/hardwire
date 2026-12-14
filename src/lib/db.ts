import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Profile, Session } from '@/types'

interface HardwireDB extends DBSchema {
  profile: { key: string; value: Profile }
  sessions: { key: string; value: Session; indexes: { byTime: number } }
}

const DB_NAME = 'hardwire'
const PROFILE_KEY = 'me'

let dbp: Promise<IDBPDatabase<HardwireDB>> | null = null

function db() {
  dbp ??= openDB<HardwireDB>(DB_NAME, 1, {
    upgrade(d) {
      d.createObjectStore('profile')
      d.createObjectStore('sessions', { keyPath: 'id' }).createIndex('byTime', 't')
    },
  })
  return dbp
}

/** Reactive proxies can't be structured-cloned; store plain JSON copies. */
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v))

export async function loadAll(): Promise<{ profile: Profile | undefined; sessions: Session[] }> {
  const d = await db()
  const [profile, sessions] = await Promise.all([
    d.get('profile', PROFILE_KEY),
    d.getAllFromIndex('sessions', 'byTime'),
  ])
  return { profile, sessions }
}

export async function saveProfile(p: Profile) {
  await (await db()).put('profile', plain(p), PROFILE_KEY)
}

export async function putSessions(list: readonly Session[]) {
  const tx = (await db()).transaction('sessions', 'readwrite')
  await Promise.all([...list.map((s) => tx.store.put(plain(s))), tx.done])
}

export async function clearAll() {
  const tx = (await db()).transaction(['profile', 'sessions'], 'readwrite')
  await Promise.all([tx.objectStore('profile').clear(), tx.objectStore('sessions').clear(), tx.done])
}

/** For tests: drop the cached connection. */
export function _resetConnection() {
  void dbp?.then((d) => d.close())
  dbp = null
}
