import { build } from 'esbuild'
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const api = process.env.API_ORIGIN || ''
if (api) {
  const url = new URL(api)
  assert(url.protocol === 'https:' && url.origin === api,'API_ORIGIN must be an HTTPS origin without a path or trailing slash')
}
if (process.env.PAGES_BUILD === 'true') assert(api, 'The Pages build requires an API origin')
const dist = new URL('../dist/',import.meta.url)
await rm(dist,{recursive:true,force:true})
await mkdir(dist)
await cp('public',dist,{recursive:true})

const js = await build({
  entryPoints:['app/main.tsx'], bundle:true, write:false, minify:true,
  jsx:'automatic', platform:'browser', target:'es2022', legalComments:'inline',
  define:{ API_ORIGIN:JSON.stringify(api), 'process.env.NODE_ENV':'"production"' }
})
const css = await build({
  stdin:{contents:'@import "./globals.css";@import "./mobile.css";@import "./zone.css";@import "./dungeons.css";',resolveDir:'app',loader:'css'},
  bundle:true, write:false, minify:true, external:['*.woff2','*.webp','*.jpg','*.svg']
})
let html=await readFile('app/index.html','utf8')
for (const [key,ext,result] of [['JAVASCRIPT','js',js],['STYLESHEET','css',css]]) {
  const bytes=result.outputFiles[0].contents
  const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12)
  const file='goldtrail-'+hash+'.'+ext
  await writeFile(new URL(file,dist),bytes)
  html=html.replace(key,file)
}
await writeFile(new URL('index.html',dist),html)
await writeFile(new URL('.nojekyll',dist),'')
console.log('Built GitHub Pages app using',api || 'the local API')
await import('./verify-build.mjs')
