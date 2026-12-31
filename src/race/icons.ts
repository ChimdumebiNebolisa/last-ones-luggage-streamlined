// Side profiles match the luggage rack, food trolley, truck and de-icer.
const bodies=[
  '<path fill="#00a6be" d="M32 7h14v6H32z"/><path fill="#ec813d" d="M34 3h11v5H34z"/><path stroke="#162437" d="M36 3v10m6-10v10"/><path fill="#ff571e" d="M3 12h44v8H2z"/><path fill="ivory" d="M15 14h18l-5 3H15z"/>',
  '<path fill="#ffbf17" d="M1 12h32V4h14v16H1z"/><path stroke="#fff4d8" stroke-width="3" d="M31 4h17"/><path stroke="#eb452c" stroke-width="3" d="M2 12h14"/><path fill="ivory" d="M35 8h9v5h-9z"/>',
  '<path fill="#b878ff" d="M3 7h16v6h27v7H3z"/><path stroke="#ffdb83" stroke-width="3" d="M1 18h6m-3-7h14m10 0h17"/><path stroke="#aebbc6" stroke-width="3" d="M16 2v10"/>',
  '<path fill="#36ebc4" d="M3 11h28V8h17v12H3z"/><path stroke="#fff4d8" stroke-width="3" d="M29 7h19M18 15h15"/><path fill="#4194e8" d="M7 6h5v5H7zm30 4h6v4h-6z"/>'
]
export function silhouette(i:number){
  return '<svg class="buggy" aria-hidden="true" viewBox="0 0 50 26"><path stroke="#97acc3" stroke-width="2" fill="none" d="M18 14l2-6m-5-2 8 3m5-6h3v11"/>'+bodies[i]+'<g fill="#142032" stroke="ivory" stroke-width="2"><circle cx="10" cy="20" r="4.5"/><circle cx="39" cy="20" r="4.5"/></g></svg>'
}
// Shared by the HUD, Lost & Found and the departures display.
const shapes:Record<number,string>={
  0:'<path stroke="#fff8ed" stroke-width="2" d="M11 16h10"/>',
  1:'<path fill="#ff8e42" d="M7 9h18l-2.5 20h-13z"/><path fill="#ffd798" d="M6 7q0-2 2-2h16q2 0 2 2l1 3H5z"/><path fill="#62304a" d="M8 15h16l-1 8H9z"/><path fill="#fff2cd" stroke="none" d="m17 14-4 6h3l-1 5 5-7h-3z"/><path d="M5 13H2m4 6H3" stroke="#ffc665"/>',
  2:'<circle cx="16" cy="16" r="14" fill="#37a9ef"/><path fill="#2563b5" stroke="none" d="M25 8a12 12 0 0 1-17 17c10 5 21-4 17-17Z"/><path fill="#b5f4ff" d="M16 7l7 3v5c0 5-4 7-7 9-3-2-7-4-7-9v-5z"/><path d="m13 15 2 2 4-4"/><path stroke="#effffe" d="M5 11a12 12 0 0 1 4-5"/>',
  3:'<path stroke="#ffe28b" stroke-width="2" d="M2 12h6m-7 6h7m-3 6h5"/><rect x="9" y="8" width="21" height="20" rx="3" fill="#ff785b"/><path d="M16 8V5h7v3M9 15h21" stroke-width="1.8"/><path fill="#ffc89c" d="M13 9h3v18h-3zm10 0h3v18h-3z"/><path d="M18 20h3m-8 1h3m7 0h3"/>',
  4:'<path fill="#31c8cd" d="M2 24c.5-3 5-4 9-6 3-2 5-4 9-4 2 0 3 1 4 3 1 3 6 2 6 6 0 5-9 6-16 6C6 29 1 28 2 24Z"/><path fill="#5be5f4" d="M14 3c1 4 6 6 6 10a6 6 0 1 1-12 0c0-4 4-5 6-10z"/><path stroke="#ddfffb" d="M13 10c-2 2-2 3-1 4m8 8c3-1 5-1 6 0M6 24h5"/>',
  5:'<path d="M10 7a11 11 0 0 1 12 0m-12 18a11 11 0 0 0 12 0" stroke="#ffb0de" stroke-width="2"/><path fill="#ff83bf" d="M2 16l7-7v4h4v6H9v4zm28 0-7 7v-4h-4v-6h4V9z"/><path fill="#fff4de" d="m16 10 4 6-4 6-4-6z"/>',
  6:'<path fill="#cc7937" d="M3 11h26v15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path fill="#f8ab5d" d="m3 11 5-6h16l5 6v5H3z"/><path fill="#ffe0a0" d="M7 15h4v5H7zm14 0h4v5h-4z"/><path fill="#fff4c7" stroke="none" d="M15 16h3v5h4l-5.5 6-5.5-6h4z"/><path d="M12 8h8"/>',
  7:'<path fill="#4be4b6" d="M9 7h17l5 4-7 12H6l-5-4z"/><path fill="#168768" d="M1 19l5 4h18l7-12v6l-7 12H6l-5-4z"/><path stroke="#eaffc2" d="m10 10 2 4-5 3m9-7 2 4-5 3m9-7 2 4-5 3" stroke-width="2"/><path stroke="#99ffca" d="M8 26h3m3 0h3m3 0h3"/>',
  8:'<path fill="#ffb563" d="M3 4h16v24H3z"/><path fill="#754039" d="m7 8 8 2v17l-8-2z"/><path fill="#fff3c0" d="M13 14h8V9l9 8-9 8v-5h-8z"/><circle fill="#ffc365" cx="10" cy="18" r="1" stroke="none"/>',
  9:'<path fill="#9ab4c3" d="M6 17h4v11H4zm16 0h4l2 11h-6z"/><path fill="#ff725a" d="M2 9h28v12H2z"/><path fill="#fff0b8" stroke="none" d="M5 10h4l-5 9H3v-4zm11 0h4l-6 10h-4zm10 0h3v2l-4 8h-5z"/><path fill="#ffe878" d="M12 9V5h8v4z"/>',
  10:'<path fill="#a897ff" d="M2 8h9V4l6 6-6 6v-4H2zm28 16h-9v4l-6-6 6-6v4h9z"/><path fill="#ffbf89" d="m18 11 2-5h6l2 5v4H18z"/><path fill="#f8e9ff" d="m4 21 2-5h6l2 5v4H4z"/><path d="M21 11h4M7 21h4"/>',
  16:'<path d="M2 12h6m-7 6h6m-4 6h5" stroke="#ffe395" stroke-width="2"/><path fill="#ed9a47" d="M9 13a9 9 0 0 1 9-9h3a9 9 0 0 1 9 9q0 3-3 4v9q0 2-2 2H13q-2 0-2-2v-9q-2-1-2-4z"/><path fill="#fff1c2" stroke="none" d="M13 13a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6q0 2-3 2v10H14V15q-1 0-1-2z"/><path fill="#fb8c43" d="m20 10-4 8h3l-1 5 6-8h-3z"/>',
  17:'<path fill="#c195ff" d="m16 3 12 4v8c0 7-7 12-12 15C11 27 4 22 4 15V7z"/><path fill="#ffcd75" d="M8 13q0-5 5-5v4q-2 0-2 3m13-2q0-5-5-5v4q2 0 2 3"/><path fill="#f9edff" d="M10 15q6-5 12 0l-2 7h-8z"/><path d="m14 20 2 1 2-1"/>',
  18:'<path fill="#57d8ff" d="M16 2 28 9v14l-12 7-12-7V9z"/><path stroke="#d9fcff" stroke-width="2" d="M16 6v20M7 11l18 10M7 21l18-10m-12-3 3 3 3-3m-6 16 3-3 3 3"/>',
  19:'<path fill="#ff8e50" d="m5 5 12 3 11-3v13L16 29 5 18z"/><path fill="#ffd071" d="m10 8 6 2v14l-6-5z"/><path fill="#fff7dc" d="m14 15 5-5 5 5h-3v6h-4v-6z"/>'
}
export function icon(id:number){
  return '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="#102039" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">'+(shapes[id]??shapes[0])+'</svg>'
}

export function specialIconId(driver:number){
  return driver===0?19:driver+15
}

export function portrait(id:number){
  const hats=[
    '<path fill="#fc712b" d="M7 19 3 2l13 6L28 2l-3 16"/><path d="m7 7 4 3m14-3-4 3" stroke="#ffedce" stroke-width="3"/>',
    '<ellipse cx="16" cy="7" rx="14" ry="6" fill="ivory"/><path d="M5 8h22l-2 5H7" fill="#142037"/><circle cx="16" cy="9" r="2" fill="gold"/>',
    '<path fill="none" d="M9 16Q-2 12 5 5t5 5m13 6q11-4 4-11t-5 5" stroke="#ffbf35" stroke-width="4"/>',
    '<path d="M6 24h20v5H6zm12 4 14-5v5z" fill="#ff492f"/>'
  ]
  return '<svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="'+['#ea6027','#8cacc7','#fbe3bc','#203855'][id]+'"/>'+hats[id]+'<g fill="ivory"><circle cx="11" cy="17" r="5"/><circle cx="21" cy="17" r="5"/></g><g fill="#13203a"><circle cx="12" cy="17" r="2"/><circle cx="20" cy="17" r="2"/></g><path d="M11 20h10l-5 5z" fill="'+(id%2?'orange':'#421f15')+'"/></svg>'
}

// One ink drawing per passport requirement, in passport order.
const motifs=[
  'M8 11l8-7 8 7M16 5v22M9 27h14',
  'M4 8h9v8H4zM19 8h9v8h-9zM8 21h16M12 25h8',
  'M4 20l3-9h18l3 9v5H4zM9 25v3m14-3v3M7 20h4m10 0h4',
  'M4 11h24v15H4zM11 11V6h10v5M10 18h12M16 13v10',
  'M16 3a13 13 0 1 0 .1 0M3 16h26M16 3q-11 13 0 26 11-13 0-26',
  'M5 9h22v17H5zM11 9V5h10v4M10 13v9m5-9h6v9h-6z',
  'M3 17l11-4 2-9 2 9 11 4-1 3-10-1-2 8-2-8-10 1z',
  'M5 15h22M4 22l7-6 5 3L27 8m-8 0h8v8',
  'M9 6h14v7q0 8-7 8t-7-8zM9 9H4q0 8 6 8m13-8h5q0 8-6 8M16 21v6m-6 0h12',
  'M5 13h17v13H5zM9 13V8h8v5M24 5v5m-3-2h6M9 20l3 3 6-6',
  'M10 4h12q4 0 4 5v14q0 5-4 5H10q-4 0-4-5V9q0-5 4-5M7 19l7-7 5 5 3-3 4 5',
  'M4 10h7l2-4h6l2 4h7v15H4zM16 13a4.5 4.5 0 1 0 .1 0',
  'M5 26l10-10-5-5h15v15l-5-5-6 6M5 6h8M5 10h2',
  'M5 25V8h9v17m5 0V8h8v17M8 13h3m11 0h2M9 28h15',
  'M4 12h24v13H4zM11 12V7h10v5M4 17h24M13 17v4h6v-4',
  'M6 6l20 20M7 14v11h14M12 9h13v11M14 9V5h7v4',
  'M16 4l11 4v8q0 7-11 12Q5 23 5 16V8zM10 16l4 4 8-9',
  'M16 3v26M5 9l22 14M5 23 27 9M12 6l4 4 4-4M12 26l4-4 4 4',
  'M16 6a11 11 0 1 0 .1 0M16 10v7l6 3M12 3h8',
  'M16 28V16L6 6m0 8V6h8M16 16 26 6m-8 0h8v8',
  'M4 8h7v7H4zM21 18h7v7h-7zM11 11h10l-3-3m3 3-3 3M21 22H9l3-3m-3 3 3 3',
  'M16 3l4 9 9 1-7 6 2 10-8-5-8 5 2-10-7-6 9-1z',
  'M5 12l8-7m-8 7 8 7M6 12h14q7 0 7 7t-7 7h-9',
  'M5 24l12-12M23 4l-5 5 5 5 5-5q2 10-9 8L9 27l-4-3M6 5l7 7M20 20l7 7'
]
export function stamp(i:number){
  return '<svg class="seal" aria-hidden="true" viewBox="-4 -4 40 40" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><circle cx="16" cy="16" r="18" stroke-dasharray="2 3"/><path d="'+motifs[i]+'"/></svg>'
}
