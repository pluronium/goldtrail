import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import assert from 'node:assert/strict'
import Home from '../app/page.tsx'
import {runs} from '../lib/dungeons.ts'

function render(hash){
 globalThis.location={hash,pathname:'/goldtrail/'}
 return renderToStaticMarkup(createElement(Home))
}
try{
 assert(render('').includes('Top routes'))
 assert.equal((render('#dungeons').match(/marker dmark/g)||[]).length,28)
 for(const r of runs){
  const page=render('#dungeons/'+r.key)
  assert(page.includes('map-'+r.map+'.webp')&&!page.includes('NaN'))
  const pins=(page.match(/class="dpin/g)||[]).length
  assert(pins>0&&pins<=r.bosses.filter(b=>b.pin).length)
  if(r.key==='dire-maul-east')assert(page.includes('× opens a group'))
 }
 console.log('Rendered the open world, dungeon overview and all dungeon floors')
}finally{
 delete globalThis.location
}
