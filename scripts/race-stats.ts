import { readFileSync,writeFileSync } from 'node:fs'
import { drivers,resolve } from '../src/race/drivers.ts'
import { roads } from '../src/race/course.ts'
import { probe } from '../src/race/probe.ts'
import type { trial } from './race-matrix.ts'
import assert from 'node:assert/strict'

const dir=process.argv[2]
const rows=[['Driver','Buggy','Top km/h','18 to 22 s','Lane change s','Shove m','Received m','Penalty s','Ice error m'].join(',')]
for(const d of drivers)for(const [j,b] of drivers.entries()){
  const {ratings}=resolve(j)
  const values=probe(ratings)
  assert(values.length===7 && values.every(Number.isFinite))
  rows.push([d.name,b.car,...values].join(','))
}
writeFileSync(dir+'/lab.csv',rows.join('\n'))
type Result=ReturnType<typeof trial>
const metrics=[['Course','Driver','Buggy','Policy','Seeds','N','Wins','Best winning seconds','Median winning margin m','Opportunities','Special uses','Items used','Refusals','Assists','Hits landed','Gate 1 losses','Gate 2 losses','Second','Comeback wins','Champions 0','Champions 1','Champions 2','Champions 3'].join(',')]
const tuples=new Set<string>()
for(const [i,road] of roads.entries()){
  const cells:{driver:number,body:number,rows:Result[]}[]=JSON.parse(readFileSync(dir+'/road-'+i+'.json','utf8'))
  assert.equal(cells.length,16)
  for(const cell of cells){
    for(const run of cell.rows){
      const id=[run.road,run.driver,run.body,run.seed,run.mode].join('-')
      assert(!tuples.has(id));tuples.add(id)
      assert.equal(run.road,i)
      assert.equal(run.driver,cell.driver)
      assert.equal(run.body,cell.body)
    }
    for(const [mode,label] of ['timed','immediate','delayed','steering','alternate'].entries()){
      const m=cell.rows.filter(r=>r.mode===mode)
      assert.deepEqual(m.map(r=>r.seed),[...Array.from({length:20},(_,t)=>9+t),1020,1021,1022,1023])
      for(const [group,sample] of [['seed 9',m.slice(0,1)],['tuning',m.slice(0,20)],['reserved',m.slice(20)]] as const){
        const n=(test:(r:Result)=>boolean)=>sample.filter(test).length
        const wins=sample.filter(r=>r.place===1).sort((a,b)=>a.margin-b.margin)
        const middle=Math.floor(wins.length/2)
        const margin=wins.length?(wins[middle].margin+wins[Math.floor((wins.length-1)/2)].margin)/2:''
        metrics.push([road.name,drivers[cell.driver].name,drivers[cell.body].car,label,group,sample.length,wins.length,
          wins.length?Math.min(...wins.map(r=>r.time)):'',margin,
          ...(['opportunities','casts','used','refused','helps','hits'] as const).map(field=>sample.reduce((sum,r)=>sum+r[field],0)),
          n(r=>r.place===4),n(r=>r.place===3),n(r=>r.place===2),wins.filter(r=>r.behind).length,
          ...drivers.map((_,d)=>n(r=>r.champion===d))].join(','))
      }
    }
  }
}
assert.equal(tuples.size,11520)
writeFileSync(dir+'/by-strategy.csv',metrics.join('\n'))
console.log(rows.length-1,'lab pairs,',tuples.size,'unique races,',metrics.length-1,'breakdowns. Seed 9 also occurs in tuning.')
