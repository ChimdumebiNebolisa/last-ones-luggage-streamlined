import { COURSE, RANKED, type Variant } from './courses.ts'

export function medal(variant:Variant, score:number) {
  const {ranked,medals} = COURSE[variant]
  if (!ranked) return ''
  if (score >= medals.gold) return 'Gold'
  if (score >= medals.silver) return 'Silver'
  if (score >= medals.bronze) return 'Bronze'
  return ''
}

// A booth handoff starts a fresh pilot. Device records are always opt-in.
export class Pilot {
  private bests = new Map<string,number>()
  private key = 'youx3:pilot:v1'

  constructor() {
    try {
      const data = JSON.parse(sessionStorage.getItem(this.key) ?? '{}')
      for (const key of RANKED) {
        const {id,ceiling} = COURSE[key]
        const score = data[id]
        if (Number.isInteger(score) && score >= 0 && score <= ceiling && score % 100 === 0) this.bests.set(id,score)
      }
    } catch { /* A blocked or corrupt store starts an empty session. */ }
  }

  get(variant:Variant) { return this.bests.get(COURSE[variant].id) }

  finish(variant:Variant, score:number) {
    const {ranked,id,ceiling} = COURSE[variant]
    const previous = this.bests.get(id)
    if (ranked && Number.isInteger(score) && score <= ceiling && score > (previous ?? -1)) {
      this.bests.set(id,score)
      try { sessionStorage.setItem(this.key, JSON.stringify(Object.fromEntries(this.bests))) } catch { /* Keep in memory. */ }
    }
    return previous
  }

  reset() {
    this.bests.clear()
    try { sessionStorage.removeItem(this.key) } catch { /* Already reset in memory. */ }
  }
}
