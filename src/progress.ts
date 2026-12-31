import { COURSE, LEVELS, RANKED, type Variant } from './courses.ts'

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
  private key = 'youx3:pilot:relay:v1'

  constructor() {
    try {
      const data = JSON.parse(sessionStorage.getItem(this.key) ?? '{}')
      for (const key of RANKED) {
        const {id,ceiling,medals} = COURSE[key]
        const score = data[id]
        if (Number.isInteger(score) && score >= medals.bronze && score <= ceiling && score % 100 === 0) this.bests.set(id,score)
      }
    } catch { /* A blocked or corrupt store starts an empty session. */ }
  }

  get(variant:Variant) { return this.bests.get(COURSE[variant].id) }

  finish(variant:Variant, score:number) {
    const {ranked,id,ceiling,medals} = COURSE[variant]
    const previous = this.bests.get(id)
    if (ranked && Number.isInteger(score) && score%100===0 && score>=medals.bronze && score <= ceiling && score > (previous ?? -1)) {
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

export const campaignPrefix = 'youx3:campaign:v1:'
const awards = ['','Cleared','Bronze','Silver','Gold']

export class Campaign {
  private earned = new Map<string,number>()

  constructor() {
    for (const {id} of LEVELS) this.refresh(id)
  }

  refresh(id:string) {
    if (!Object.hasOwn(COURSE,id)) return
    const key=campaignPrefix+id
    try {
      const raw=localStorage.getItem(key)??''
      let value=(COURSE[id].ranked ? /^[234]$/ : /^1$/).test(raw) ? Number(raw) : 0
      // Two tabs may finish before either sees the other's write. Higher
      // medals have independent, write-once markers. Keep the old key readable.
      if (COURSE[id].ranked) {
        for(let tier=4;tier>value && tier>=3;tier--) {
          if(localStorage.getItem(key+':'+tier)==='1') {
            value=tier
            break
          }
        }
      }
      if (value>(this.earned.get(id)??0)) this.earned.set(id,value)
      if (value && String(value)!==raw) localStorage.setItem(key,String(value))
    } catch { /* Memory only. */ }
  }

  award(id:string) { return awards[this.earned.get(id)??0] }
  get remaining() { return LEVELS.filter(l=>!this.earned.has(l.id)) }
  get count() { return this.earned.size }

  finish(id:string,score:number,ranked:boolean) {
    const course=COURSE[id]
    if (!course || !Number.isInteger(score) || score%100!==0 || (course.ranked && !ranked) || score<course.medals.bronze || score>course.ceiling) return
    const value=course.ranked ? awards.indexOf(medal(id,score)) : 1
    this.refresh(id)
    if (value<=(this.earned.get(id)??0)) return
    this.earned.set(id,value)
    try {
      const key=campaignPrefix+id
      if (value>=3) localStorage.setItem(key+':'+value,'1')
      localStorage.setItem(key,String(value))
    } catch { /* Keep this clear in memory. */ }
  }
}
