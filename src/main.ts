import './style.css'
import './alpine.css'
import { mountDisplay } from './display.ts'

if (new URLSearchParams(location.search).has('display')) mountDisplay()
else void import('./game.ts').catch(() => {
  const main = document.querySelector('main')!
  main.dataset.state = 'loading'
  document.getElementById('loadText')!.textContent = 'Flight failed to load. Check your connection and try again.'
  const reload = document.getElementById('reload')!
  reload.hidden = false
  reload.onclick = () => location.reload()
  reload.focus()
})
