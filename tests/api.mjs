import assert from 'node:assert/strict'
import worker from '../worker/index.ts'
import { traded, loadMarket, publicOrigin } from '../lib/market.ts'

const origin='https://example.github.io'
const env={ALLOWED_ORIGIN:origin, RELEASE:'test-release'}
const call=(path,method='GET',from=origin)=>worker.fetch(new Request('https://example.workers.dev'+path,{
  method,headers:{Origin:from}
}),env)
const path='/api/prices?market=US-PvP-Horde'
assert.equal((await call(path,'GET',origin+'.example.com')).status,403)
assert.equal((await call(path,'POST')).status,405)
assert.equal((await call('/bad')).status,404)
assert.equal((await call('/api/prices?market=unknown')).status,400)
assert.equal((await call(path,'OPTIONS')).status,204)
const health=await call('/api/health')
assert.equal(health.headers.get('access-control-allow-origin'),origin)
assert.deepEqual(await health.json(),{ok:true,release:env.RELEASE})
const saved=globalThis.fetch
try {
  let calls=0
  globalThis.fetch=async url=>{
    calls++
    assert.match(url,/^https:\/\/umbralmarket\.com\//)
    return Response.json({fields:['id','minp','bkey'],rows:traded.map(id=>[id,600,'']),ts:Math.floor(Date.now()/1000)})
  }
  const [a,b]=await Promise.all([call(path),call(path)])
  assert.equal(a.status,200)
  assert.equal(a.headers.get('access-control-allow-origin'),origin)
  assert.equal(a.headers.get('vary'),'Origin')
  assert.equal((await a.json()).key,'US-PvP-Horde')
  assert.equal((await b.json()).connection,'unconfigured')
  await call(path)
  assert.equal(calls,1)
  const pub=await loadMarket(publicOrigin,'US-PvP-Alliance',AbortSignal.timeout(3000))
  assert.equal(pub.source,'Umbral Market')
  assert.equal(pub.key,'US-PvP-Alliance')
  assert.equal(pub.values[traded[0]],600)
  globalThis.fetch=async url=>{
    assert.match(url,/^https:\/\/example\.workers\.dev\/api\/prices\?market=US-PvP-Alliance&items=/)
    return Response.json({...pub,source:'Blizzard',connection:'direct'})
  }
  assert.equal((await loadMarket('https://example.workers.dev',pub.key,AbortSignal.timeout(3000))).source,'Blizzard')
}finally{globalThis.fetch=saved}
console.log('Worker routing, origin, fallback and cache checks passed')
