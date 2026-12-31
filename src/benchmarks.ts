import results from './practice.json' with { type:'json' }

const names=['ACE','JET','ION','SKY','ICE','FOX','ARC','EON','EKO','SUN','SOL','MIA','RIO','MAX']
export const BENCHMARKS=Object.fromEntries(Object.entries(results).map(([key,points])=>[
  key, points.map((score,i)=>({name:names[i],score})).sort((a,b)=>b.score-a.score)
]))
