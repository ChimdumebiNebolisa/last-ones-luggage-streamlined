import assert from 'node:assert/strict'
import { build } from 'vite'

const outDir=process.argv[2]
assert(/^output\/race-profiles\/\d+\/control$/.test(outDir))
await build({build:{outDir},plugins:[{name:'no-pickups',enforce:'pre',
  transform(source,id){
    if(id.endsWith('/race/sim.ts')){
      const control=source.replace('policy:0,pickups:true,session:0','policy:0,pickups:false,session:0')
      assert.notEqual(control,source)
      return control
    }
  }}]})
