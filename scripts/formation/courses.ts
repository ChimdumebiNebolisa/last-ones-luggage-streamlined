export const RANKED = ['A', 'interlock', 'convergence'] as const
export type Ranked = typeof RANKED[number]
export type Variant = Ranked | 'B' | 'academy'
// roles[i] is the only flight (zero based) eligible for pads[i].
export type Gate = { readonly at: number; readonly pads: readonly number[]; readonly roles?: readonly number[] }

const opening = [
  { at: 105, pads: [1, 2, 3] },
  { at: 239, pads: [0, 1, 2] },
  { at: 299, pads: [2, 3, 4] },
]

export const COURSES: Record<Variant, readonly (readonly Gate[])[]> = {
  A: [[
    ...opening,
    { at: 444, pads: [1, 3, 4] },
    { at: 586, pads: [2, 3, 4] },
    { at: 646, pads: [0, 1, 2] },
  ]],
  B: [
    opening,
    [
      { at: 109, pads: [0, 1, 3] },
      { at: 236, pads: [1, 2, 4] },
      { at: 296, pads: [0, 1, 2] },
    ],
    [
      { at: 120, pads: [1, 3, 4] },
      { at: 207, pads: [0, 2, 3] },
      { at: 267, pads: [1, 2, 4] },
    ],
  ],
  academy: [[
    { at: 90, pads: [1, 2, 3] },
    { at: 194, pads: [0, 1, 3] },
    { at: 298, pads: [1, 3, 4] },
  ]],
  interlock: [[
    { at: 86, pads: [1, 2, 4] },
    { at: 206, pads: [0, 1, 2] },
    { at: 266, pads: [2, 3, 4] },
    { at: 326, pads: [0, 1, 2] },
    { at: 462, pads: [2, 3, 4] },
    { at: 522, pads: [0, 1, 2] },
    { at: 636, pads: [1, 2, 4] },
  ]],
  convergence: [[
    { at: 84, pads: [1, 2, 3] },
    { at: 180, pads: [0, 1, 2] },
    { at: 240, pads: [2, 3, 4], roles: [1, 2, 0] },
    { at: 336, pads: [1, 2, 3] },
    { at: 432, pads: [2, 3, 4] },
    { at: 492, pads: [0, 1, 2], roles: [2, 0, 1] },
    { at: 586, pads: [1, 2, 3] },
    { at: 646, pads: [0, 1, 2] },
  ]],
}

for (const sectors of Object.values(COURSES)) {
  for (const gates of sectors) {
    for (const gate of gates) {
      Object.freeze(gate.pads)
      if (gate.roles) Object.freeze(gate.roles)
      Object.freeze(gate)
    }
    Object.freeze(gates)
  }
  Object.freeze(sectors)
}
Object.freeze(COURSES)

function circuit(variant: Variant, name: string, description: string, duration: number, bronze: number, silver: number) {
  const gateCount = COURSES[variant].flat().length
  const ceiling = gateCount * 600
  return Object.freeze({
    name, description, id: variant + '-v1', duration, gateCount, ceiling,
    ranked: RANKED.some(key => key === variant),
    medals: Object.freeze({ bronze, silver, gold: ceiling }),
  })
}

export const COURSE = Object.freeze({
  A: circuit('A', 'Echo', 'Fly the classic six gates and fill the open pads.', 720, 1800, 3000),
  B: circuit('B', 'Micro-sectors', 'Archived three-sector comparison.', 360, 0, 0),
  academy: circuit('academy', 'First Contact', 'Learn to hold a pad and join your earlier flights.', 360, 0, 0),
  interlock: circuit('interlock', 'Interlock', 'Plan two turns ahead through tightly spaced gates.', 720, 2100, 3300),
  convergence: circuit('convergence', 'Convergence', 'At marked gates take the pad matching your flight number.', 720, 2400, 3600),
})
