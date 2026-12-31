import './style.css'
import { display } from './feed.ts'

if(new URLSearchParams(location.search).has('display')) display()
else void import('./game.ts').catch(error=>{
  console.error(error)
  dispatchEvent(new Event('flight-error'))
})
