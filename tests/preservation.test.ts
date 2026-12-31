import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { baseline, digest } from '../scripts/baseline.ts'

it('preserves all eight pre-upgrade A/B flights, including skipped render frames', () => {
  const path = 'docs/evidence/v3-classic.json'
  const before = gunzipSync(readFileSync(path + '.gz')).toString('utf8')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  expect(digest(JSON.parse(before))).toBe(manifest.canonical)
  // 60, 120, 30 Hz and a mixed grouping of 60 Hz steps. No simulation time is dropped.
  for (const groups of [[1], [0, 1], [2], [0, 1, 4, 2, 1, 3]]) {
    const after = baseline(groups)
    expect(digest(after)).toBe(manifest.canonical)
    expect(JSON.stringify(after) === before).toBe(true)
  }
})
