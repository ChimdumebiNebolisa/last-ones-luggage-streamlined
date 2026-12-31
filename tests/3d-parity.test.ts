import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { snapshots } from '../scripts/snapshots.ts'
import { frame, receiver, visibleRow } from '../scripts/formation/presentation.ts'

const original=gunzipSync(readFileSync('docs/evidence/3d-samples.json.gz'))
it('matches the original uncompressed archive hash', () => {
  expect(createHash('sha256').update(original).digest('hex')).toBe('60369af9be926762785c9520e1bd41a793986502086f0840f964714e32795c74')
})

for (const cadence of [[1],[0,1],[2],[0,1,4,2,1,3]]) {
  it('preserves all 25 flights at tick grouping '+cadence.join(','), () => {
    const actual=snapshots(cadence,run=>{
      const f=frame(run,false,run.tick-1-(run.ledger.at(-1)?.tick??-100),run.elapsed%2===0)
      for (const gate of run.gates) if (visibleRow(gate.at-f.sample)) {
        for(const i of gate.pads.keys()) receiver(f.run,gate,i)
      }
    })
    expect(Buffer.from(JSON.stringify(actual)).equals(original)).toBe(true)
  })
}

it('keeps the inclusive 145-tick preview, past cutoff and true contact interval', () => {
  expect([146,145,-22,-23].map(visibleRow)).toEqual([false,true,true,false])
})
