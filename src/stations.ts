// Clockwise from 12 o'clock. File IDs match the CC0 source list in public/NOTICES.md.
export const stations=[
  {name:'Summit FM',frequency:'98.6',genre:'Electronic',tracks:[1,2,0]},
  {name:'Pulse',frequency:'101.2',genre:'House',tracks:[3,4,5]},
  {name:'Block 8',frequency:'88.8',genre:'Hip hop',tracks:[6,7,8]},
  {name:'Dusk',frequency:'92.4',genre:'Chillout',tracks:[9,10,11]},
  {name:'Radio off',frequency:'',genre:'',tracks:[]},
  {name:'Bolt',frequency:'107.1',genre:'Drum and bass',tracks:[12,13,14]},
  {name:'Sol',frequency:'95.7',genre:'Funk',tracks:[15,16,17]},
  {name:'Rewind',frequency:'89.5',genre:'Retro',tracks:[18,19,20]},
]
const titles=['Groove Out','Arpent','ElectroLush','Aquabeat','Watery Groove','Room to Breathe',
  'Hip Hop Driver','Lost in Thought','Thick Beat','3 am West End','Chill Urban','Electro Chill E',
  'Energy','Drive','Squish','Urban Funk A','Urban Funk B','Flattened Funk','80s Incarnate','Bit Bit Loop','Discoed']

export function song(id:number){
  const artist=id===9?'statusq':id===1 || id===19?'Kevin MacLeod':'Frank Nora'
  return {title:titles[id],artist}
}

const marks=[
  '<circle cx="50" cy="50" r="50" fill="#ff680e"/><path fill="#faf3e1" d="M0 60 32 41 38 44 64 32 84 49 100 54V100H0Z"/><path fill="#075199" d="M0 63 32 44 17 57 39 49 29 58 54 50 65 34 63 43 79 52 71 45 100 58V100H0Z"/><path fill="#002d58" d="M0 72 33 56 55 70 83 54 100 63V100H0Z"/><path fill="#001b36" d="M0 82 48 62 68 74 100 64V100H0Z"/>',
  [16,43,73,98,78,54,86,49,19].map((h,i)=>'<rect fill="#1178ff" x="'+(2+11*i)+'" y="'+(50-h/2)+'" width="8.5" height="'+h+'" rx="4"/>').join(''),
  '<g fill="#f03415"><path d="M47 7 30 25 43 31 20 84 32 96 64 96 87 71 76 46 82 30 66 12Z"/><text x="19" y="95" font-size="111" font-family="Arial" font-weight="900">8</text></g><text x="8" y="86" font-size="111" font-family="Arial" font-weight="900" fill="#ffedcd">8</text>',
  '<path fill="#a974fc" d="M74 15a40 40 0 1 0 7 63A34 34 0 0 1 74 15"/><path fill="#ffeec9" d="m83 28 4 13 12 4-12 4-4 14-5-14-12-4 12-4zM56 51l3 7 7 3-7 2-3 8-3-8-7-2 7-3Z"/>',
  '<path fill="#ffeed4" d="M7 39h17l22-21v64L24 61H7Z"/><path stroke="#ffeed4" stroke-width="8" d="m60 35 30 30M60 65l30-30"/>',
  '<path fill="#c3ff28" d="M58 3h32L56 40h30L13 99l24-44H12Z"/>',
  Array.from({length:8},(_,i)=>'<ellipse fill="'+(i%2?'#ffb900':'#ff8700')+'" cx="50" cy="26" rx="15" ry="24" transform="rotate('+45*i+' 50 50)"/>').join('')+'<circle fill="#ffe3a9" cx="50" cy="50" r="14"/>',
  '<rect x="1" y="17" width="98" height="65" rx="4" fill="#ffe8c3"/><rect x="1" y="27" width="98" height="27" fill="#0b1320"/><path stroke="#ff7934" stroke-width="7" d="M1 57h98"/><path stroke="#ffba26" stroke-width="5" d="M1 63h98"/><rect x="20" y="31" width="60" height="20" rx="10" fill="#ffe8c3"/><path fill="#0b1320" d="M35 37h30v8H35ZM20 82l5-13h50l5 13Z"/><circle cx="30" cy="41" r="6"/><circle cx="70" cy="41" r="6"/>',
]
export function emblem(index:number){
  return '<svg viewBox="0 0 100 100" aria-hidden="true">'+marks[index]+'</svg>'
}
