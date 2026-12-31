import { COURSE } from './courses.ts'

export type Entry = { id: string; name: string; score: number }
const limit = 20

export class Board {
  entries: Entry[] = []
  persistent = true
  private readonly key: string
  private readonly minimum: number
  private readonly ceiling: number

  constructor(config: string) {
    this.key = 'youx3:board:v1:' + config
    const course = Object.values(COURSE).find(c => c.id === config)
    this.minimum = course?.medals.bronze ?? Infinity
    this.ceiling = course?.ranked ? course.ceiling : -1
    this.refresh()
  }

  refresh(key: string | null = null) {
    if (this.ceiling < 0 || !this.persistent || (key !== null && key !== this.key)) return
    let raw
    try { raw = localStorage.getItem(this.key) } catch { this.persistent = false; return }
    this.decode(raw)
  }

  private decode(raw: string | null) {
    this.entries = []
    if (!raw) return
    let data
    try { data = JSON.parse(raw) } catch { return }
    if (!Array.isArray(data)) return
    for (const entry of data.slice(0, limit)) {
      if (this.valid(entry) && !this.entries.some(e => e.id === entry.id)) {
        const { id, name, score } = entry
        this.entries.push({ id, name, score })
      }
    }
    this.entries.sort((a, b) => b.score - a.score)
  }

  private valid(entry: Entry) {
    return typeof entry?.id === 'string' && /^[\w:-]{1,96}$/.test(entry.id) &&
      typeof entry.name === 'string' && /^(GUEST|[A-Z0-9]{1,3})$/.test(entry.name) &&
      Number.isInteger(entry.score) && entry.score >= this.minimum && entry.score <= this.ceiling && entry.score % 100 === 0
  }

  // Web Locks alone do not invalidate a different window's cached localStorage.
  // Serialize read/modify/write in one browser transaction. The synchronous
  // mirror lets the menus, storage events and spectator read the last commit.
  private transaction<T>(commit: () => T) {
    return new Promise<T>((resolve, reject) => {
      const request = indexedDB.open('youx3:relay:v1', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('boards')
      request.onerror = reject
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('boards', 'readwrite')
        const store = tx.objectStore('boards')
        const read = store.get(this.key)
        let result: T, saved: Entry[]
        let published = false
        let before: string | null
        tx.onabort = () => {
          // A transaction can still abort after its last request succeeds.
          if (published) {
            try {
              if (before === null) localStorage.removeItem(this.key)
              else localStorage.setItem(this.key, before)
            } catch { this.persistent = false }
          }
          reject(tx.error)
        }
        read.onsuccess = () => {
          if (read.result === undefined) this.refresh()
          else this.decode(read.result)
          result = commit()
          saved = this.entries.slice()
          const write = store.put(JSON.stringify(saved), this.key)
          write.onsuccess = () => {
            // Fail both writes together if the synchronous mirror is full.
            try { before = localStorage.getItem(this.key) } catch { tx.abort(); return }
            this.publish(saved)
            published = this.persistent
            if (!published) tx.abort()
          }
        }
        tx.oncomplete = () => {
          this.entries = saved
          resolve(result)
        }
        db.close()
      }
    })
  }

  private publish(entries = this.entries) {
    if (!this.persistent) return
    try {
      if (entries.length) localStorage.setItem(this.key, JSON.stringify(entries))
      else localStorage.removeItem(this.key)
    } catch { this.persistent = false }
  }

  private async change<T>(commit: () => T): Promise<T> {
    if (!this.persistent) return commit()
    const update = () => {
      if (typeof window !== 'undefined' && typeof indexedDB !== 'undefined') return this.transaction(commit)
      this.refresh()
      const result = commit()
      this.publish()
      return result
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.locks) return await navigator.locks.request(this.key, update)
      return await update()
    } catch {
      this.persistent = false
      return commit()
    }
  }

  save(id: string, name: string, score: number) {
    if (this.ceiling < 0) return Promise.resolve(0)
    return this.change(() => this.insert(id, name, score))
  }

  private insert(id: string, name: string, score: number) {
    const saved = this.entries.findIndex(entry => entry.id === id)
    if (saved >= 0) return saved + 1
    const initials = name.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const entry = { id, name: !initials || initials === 'GUEST' ? 'GUEST' : initials.slice(0, 3), score }
    if (!this.valid(entry)) return 0
    // Insert after equal scores so storage order breaks ties even after a reload.
    const index = this.entries.findIndex(e => e.score < score)
    const position = index < 0 ? this.entries.length : index
    if (position === limit) return limit + 1
    this.entries.splice(position, 0, entry)
    this.entries.splice(limit)
    return position + 1
  }

  clear() {
    if (this.ceiling<0) return Promise.resolve()
    return this.change(() => {
      this.entries = []
    })
  }
}
