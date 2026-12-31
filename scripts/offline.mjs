import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const port = Number(process.argv[2] ?? 4174)
const root = join(import.meta.dirname, '..', 'dist')
const assets = join(root, 'assets')
const types = { html: 'text/html; charset=utf-8', svg: 'image/svg+xml', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', md: 'text/plain', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', webp:'image/webp', mp3:'audio/mpeg', mp4:'video/mp4' }
const files = new Map()

// Load the static build once. A request can only select a key in this map.
function add(name) {
  const file = join(root, name)
  if (!lstatSync(file).isFile()) throw new Error(`Expected a regular build file: ${name}`)
  files.set('/' + name, { type: types[name.split('.').at(-1)], body: readFileSync(file) })
}

if (!lstatSync(root).isDirectory() || !lstatSync(assets).isDirectory()) throw new Error('Expected a local dist/assets directory')
add('index.html')
add('relay/index.html')
files.set('/relay/',files.get('/relay/index.html'))
add('mark.svg')
add('luggage.svg')
add('luggage.png')
add('relay-icon.png')
add('flight-009.jpg')
add('NOTICES.md')
add('proof.html')
for(const name of readdirSync(join(root,'radio'))){
  if(/^\d+\.mp3$/.test(name)) add('radio/'+name)
}
for (const name of readdirSync(join(root, 'proof'))) {
  if (/^[a-z-]+\.(png|jpg)$/.test(name)) add('proof/' + name)
}
for (const name of readdirSync(join(root, 'licenses'))) {
  if (/^[\w-]+\.txt$/.test(name)) add('licenses/' + name)
}
for (const name of readdirSync(assets)) {
  if (/^[\w.-]+-[\w-]{8}\.(js|css|woff2|jpg|webp|mp4|png|svg)$/.test(name)) add('assets/' + name)
}

createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405, { Allow: 'GET, HEAD' }).end()
  const path = request.url.split('?')[0]
  if(path==='/relay') return response.writeHead(308,{Location:'/relay/'+request.url.slice(path.length)}).end()
  const file = files.get(path === '/' ? '/index.html' : path)
  if (!file) return response.writeHead(404).end()
  const headers = { 'Content-Type': file.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  const size = file.body.length
  if (file.type === 'video/mp4' || file.type === 'audio/mpeg') {
    headers['Accept-Ranges'] = 'bytes'
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? '')
    if (request.method === 'GET' && range) {
      const start = Number(range[1]), end = Math.min(size - 1, Number(range[2] || size - 1))
      if (start > end) return response.writeHead(416, { 'Content-Range': 'bytes */' + size }).end()
      response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end-start+1 })
      return response.end(file.body.subarray(start,end+1))
    }
  }
  response.writeHead(200, { ...headers, 'Content-Length': size })
  response.end(request.method === 'HEAD' ? undefined : file.body)
}).listen(port, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:' + port + '/ to play. Press Ctrl+C to stop.')
})
