import { readFile, readdir, access } from 'node:fs/promises'
import assert from 'node:assert/strict'
const read=file=>readFile('dist/'+file,'utf8')
const html=await read('index.html')
const base=new URL('https://example.github.io/unrelated-repo-name/')
async function check(path){
  const url=new URL(path,base)
  assert(url.href.startsWith(base.href),'Resource escapes the Pages directory: '+path)
  await access('dist/'+url.href.slice(base.href.length))
}
let assets=''
for (const [,file] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  await check(file)
  if(file.endsWith('.css')){
    const css=await read(file)
    for (const [,url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) await check(url)
    assert(css.includes('art0.webp') && css.includes('inter.woff2'))
  }
  if (file.endsWith('.js')) assets=await read(file)
}
assert(assets.includes('Wildbreath Chimaerok') && assets.includes('Child of Tortolla'))
assert(assets.includes('./icons/') && assets.includes('./zones/'))
assert(!/["'(]\/(?:zones\/|icons\/|art\d|hyjal\.webp|favicon\.svg)/.test(assets))
if (process.env.API_ORIGIN) assert(assets.includes(process.env.API_ORIGIN))
assert(assets.includes('/api/prices?market=') && assets.includes('/api/forever/v1/items?region='))
assert(!/BLIZZARD_CLIENT_|CLOUDFLARE_API_TOKEN|oauth\.battle\.net/.test(assets),'Server code entered the public bundle')
for (const path of await readdir('dist',{recursive:true})) {
  assert(!/(^|[/\\])(?:\.env|\.dev\.vars|\.git|node_modules|worker|scripts|wrangler)|\.(ts|tsx|map)$/.test(path),path)
}
console.log('Verified relative URLs, Pages bundle and server separation')
