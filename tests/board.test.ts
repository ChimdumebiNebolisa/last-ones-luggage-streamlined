import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Board } from '../src/board.ts'

const records = new Map<string, string>()
const key = 'youx3:board:v1:A-relay-v1'

beforeEach(() => {
  records.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => records.get(k) ?? null,
    setItem: (k: string, v: string) => records.set(k, v),
    removeItem: (k: string) => records.delete(k),
  })
})
afterEach(() => { vi.unstubAllGlobals() })

it('ranks equal scores in first-save order and ignores repeated run IDs after reload', async () => {
  const board = new Board('A-relay-v1')
  expect(await board.save('one', 'a-a1!', 1300)).toBe(1)
  expect(await board.save('two', '', 1300)).toBe(2)
  expect(await board.save('three', 'TST', 1600)).toBe(1)
  const restored = new Board('A-relay-v1')
  expect(await restored.save('two', 'NEW', 1200)).toBe(3)
  expect(restored.entries.map(e => e.name)).toEqual(['TST', 'AA1', 'GUEST'])
  expect(restored.persistent).toBe(true)
  const other = new Board('summit-relay-v1')
  expect(other.entries).toHaveLength(0)
  expect(await other.save('one', 'XYZ', 4500)).toBe(1)
  await restored.clear()
  expect(new Board('A-relay-v1').entries).toHaveLength(0)
  expect(new Board('summit-relay-v1').entries).toHaveLength(1)
})

it('keeps twenty entries including the oldest tie at the cutoff', async () => {
  const board = new Board('A-relay-v1')
  for (let i = 0; i < 20; i++) expect(await board.save(String(i), 'AAA', 1100)).toBe(i + 1)
  expect(await board.save('too-late', 'BBB', 1100)).toBe(21)
  expect(await board.save('best', 'WIN', 3000)).toBe(1)
  const { entries } = new Board('A-relay-v1')
  expect(entries).toHaveLength(20)
  expect(entries.at(-1)?.id).toBe('18')
})

it('skips invalid records and duplicate IDs, recovering even after a malformed payload', async () => {
  for (const bad of ['{', 'null', '{}']) {
    records.set(key, bad)
    expect(new Board('A-relay-v1').entries).toEqual([])
  }
  const entry = { id: 'x', name: 'ME', score: 1200 }
  records.set(key, JSON.stringify([null, {}, { ...entry, name: '<b>' }, { ...entry, score: 5400 },
    { ...entry, score: -100 }, { ...entry, score: 5 }, { ...entry, id: '' }, entry, entry]))
  const board = new Board('A-relay-v1')
  expect(board.entries).toEqual([entry])
  expect(await board.save('bad', 'XX', Infinity)).toBe(0)
  expect(await board.save('short', 'XX', 900)).toBe(0)
  expect(await board.save('next', 'XX', 1000)).toBe(2)
  expect(new Board('A-relay-v1').entries).toEqual(board.entries)
})

it('retains scores for this page if storage is unavailable or fills up', async () => {
  const board = new Board('A-relay-v1')
  await board.save('one', 'A', 1600)
  vi.stubGlobal('localStorage', undefined)
  expect(await board.save('two', 'B', 1100)).toBe(2)
  expect(board.persistent).toBe(false)
  const blocked = new Board('A-relay-v1')
  expect(blocked.persistent).toBe(false)
  expect(await blocked.save('one', '', 1300)).toBe(1)
  expect(await blocked.save('one', '', 1300)).toBe(1)
  await blocked.clear()
  expect(blocked.entries).toEqual([])
})

it('serializes open tabs, reloads ties and never brings back cleared pilots', async () => {
  const a = new Board('A-relay-v1'), b = new Board('A-relay-v1')
  const ranks = await Promise.all([a.save('one', 'ONE', 1500), b.save('two', 'TWO', 1500)])
  expect(ranks).toEqual([1, 2])
  a.refresh(key)
  expect(a.entries.map(e => e.name)).toEqual(['ONE', 'TWO'])
  await b.clear()
  expect(await a.save('new', 'NEW', 1500)).toBe(1)
  b.refresh(key)
  expect(b.entries).toEqual([{id: 'new', name: 'NEW', score: 1500}])
})
