import hyjalPrices from './hyjal-prices.json'
import assert from "node:assert/strict"
import {simulate,defaults,routes,targets,restoreSettings} from "../lib/model.ts"
import {markets,traded,parseFeed,initialKey,pvpDefault} from "../lib/market.ts"
import {prices} from "../worker/auction.ts"
import snap from "../lib/snapshot.json"
assert.equal(markets.length,16)
assert.equal(initialKey,'US-PvP-Alliance')
assert.equal(snap.key,initialKey)
assert.equal(pvpDefault(''),initialKey)
for(const m of markets){
 const key=pvpDefault(m.key)
 const pvp=markets.find(h=>h.key===key)
 assert.equal(pvp.region,m.region)
 assert.equal(pvp.faction,m.faction)
 assert.equal(pvp.set,'A')
 assert.equal(pvp.ruleset,1)
 assert.equal(pvp.house,m.faction==='horde'?113:110)
}
import {mapFor} from "../lib/path.ts"
assert.equal(routes.length,50)
assert.equal(new Set(routes.map(r=>r.key)).size,50)
const zones=new Set(routes.map(r=>r.id))
assert.equal(zones.size,16)
for(const id of zones){
 const group=routes.filter(r=>r.id===id)
 const count=id==="hyjal"?5:3
 assert.equal(group.length,count)
 assert.equal(new Set(group.map(r=>r.mob)).size,count)
 assert.equal(new Set(group.map(r=>JSON.stringify(mapFor(id,r.key).loop.map(p=>p.slice(0,2))))).size,count)
 for(const r of group){
  if(r.secondTarget)assert.deepEqual(targets(r),['Predatory Hyjal Stag','Child of Tortolla'])
  else assert.ok(mapFor(id,r.key).mobs.some(p=>p[2]===r.mob))
  assert.ok(r.foreverDrops.length>0)
  assert.ok(defaults(r).seconds<=50)
 }
}
import geo from "../lib/locations.json"
import fs from "node:fs"
for(const r of routes){
 const points=mapFor(r.id,r.key)
 assert.ok(fs.existsSync('public/zones/'+r.id+'.jpg'))
 assert.ok(points.loop.length>=5)
 for(const key of ['loop','herbs','ore','mobs']){
  assert.ok(points[key].length>0)
  for(const [x,y,label] of points[key])assert.ok(x>0&&x<100&&y>0&&y<100&&label)
 }
 for(const [x,y] of points.loop)assert.ok(points.mobs.some(([a,b])=>Math.hypot(x-a,(y-b)/1.5)<13),r.id)
}
assert.ok(geo.hyjal.herbs.some(p=>p[2]==='Demonsage'))
assert.ok(geo.hyjal.ore.some(p=>p[2]==='Heavy Thorium Vein'))
for(const id of [5471,248824,248825,248821])assert.ok(traded.includes(id)&&snap.values[id]>0&&fs.existsSync('public/icons/'+id+'.jpg'))
assert.deepEqual(traded.filter(id=>!snap.values[id]),[4589]) // Long Elegant Feather had no listings
for(const r of routes){
 const c=defaults(r), result=simulate(r,c,snap.values,snap.sales)
 console.log(r.zone,result.total.toFixed(2),result.profession, result.listedTotal.toFixed(2))
 assert.ok(result.total>0)
 assert.equal(result.total,Math.max(...result.options.map(o=>o.total)))
 assert.ok(Math.abs(result.total-result.items.reduce((s,i)=>s+i.gold,result.cash))<1e-9)
 assert.equal(simulate(r,{...c,competition:100},snap.values,snap.sales).total,0)
 assert.ok(simulate(r,{...c,competition:50},snap.values,snap.sales).total<=result.total)
 for(const p of result.options){
  if(p.name.includes(' + ')){
   const selected=simulate(r,{...c,profession:p.name,runProfession:'Skinning',runKills:999},snap.values,snap.sales)
   assert.equal(selected.timed,false)
   assert.equal(selected.total,p.total)
   assert.equal(selected.items.filter(i=>i.source==='Drop').length,result.base.length)
   const baseGold=selected.base.reduce((n,row)=>n+row.gold,selected.cash)
   assert.ok(Math.abs(baseGold+selected.added-selected.total)<1e-8)
   assert.ok(Math.abs(p.lap*p.laps-3600)<1e-7)
   assert.ok(Math.abs(p.distance/c.speed*p.laps+p.kills*(c.seconds+(p.name.includes('Skinning')?c.skin:0))+p.harvests*c.harvest-3600)<1e-6)
   for(const skill of p.name.split(' + ')){
    assert.ok(p.items.some(i=>i.source===skill))
    assert.ok(p.kills<=result.options.find(o=>o.name===skill).kills+1e-7)
   }
  }
  assert.ok(p.kills<=Math.min(3600/c.seconds,c.spawns*60/c.respawn)+1e-7)
  if(p.sites)assert.ok(p.harvests<=p.sites*c.availability/100*Math.min(p.laps,60/c.herbMinutes)+1e-7)
  for(const i of p.items)if(!i.stack)assert.ok(i.sites>0,r.id+' '+i.name)
 }
 for(const item of result.items){
  assert.ok(Number.isFinite(item.each)&&item.each>=item.merchant,r.key+' '+item.name)
  assert.ok(Math.abs(item.gold*10000-item.qty*item.each)<1e-7)
  if(item.stack)assert.equal(item.perDrop,item.each*item.stack)
 }
 if(!r.herbalism.length)continue
 const h=patch=>simulate(r,{...c,profession:'Herbalism',...patch},snap.values,snap.sales)
 assert.equal(h({availability:0}).harvests,0)
 assert.ok(h({seconds:3600}).harvests<h({}).harvests)
 assert.ok(h({speed:3}).lap>h({speed:9}).lap)
 assert.ok(h({herbMinutes:200}).harvests<h({}).harvests)
 assert.equal(h({gather:0}).added,0)
 assert.ok(Math.abs(simulate(r,{...c,respawn:60,spawns:1},snap.values,snap.sales).kills-1)<1e-8)
 assert.equal(simulate(r,{...c,fee:100},snap.values,snap.sales).total,simulate(r,c,{}).total)
}
const hyjal=routes.find(r=>r.id==='hyjal')
const manual=simulate(hyjal,{...defaults(hyjal),profession:'Skinning',rates:{Skinning248825:0}},snap.values,snap.sales)
assert.equal(manual.items.find(x=>x.id===248825).qty,0)
assert.ok(routes.find(r=>r.id==='tanaris').drops.some(([id,,pct])=>id===4555&&pct===58.15))
for(const r of routes){
 for(const group of [r.drops,r.skinning,r.mining,r.herbalism]){
  assert.equal(new Set(group.map(row=>row[0])).size,group.length)
  for(const [id,,rate] of group)assert.ok(rate>=0&&rate<=100&&fs.existsSync('public/icons/'+id+'.jpg'))
 }
}
const silithus=routes.filter(r=>r.id==='silithus')
assert.deepEqual(silithus.map(r=>r.mob),['Stonelash Scorpid','Dust Stormer','Twilight Avenger'])
for(const route of silithus){
 const sim=simulate(route,defaults(route),snap.values,snap.sales)
 assert.ok(sim.options.some(o=>o.name==='Mining + Herbalism'&&o.veins>0&&o.harvests>o.veins))
 assert.equal(sim.options.some(o=>o.name==='Skinning + Mining'),route.mob==='Stonelash Scorpid')
 for(const [id] of [...route.drops,...route.skinning,...route.mining,...route.herbalism]){
  if(traded.includes(id))assert.ok(snap.values[id]>0)
 }
}
assert.equal(silithus[0].skinSample,2511)
assert.ok(!geo.silithus.ore.some(p=>p[2].includes('Ooze Covered')))
const chimera=routes.find(r=>r.key==='hyjal-249490')
const cradle=routes.find(r=>r.key==='hyjal-cradle')
// A whole Heavy Thorium vein is one stop even when it produces several items.
for(const r of [chimera,cradle]){
 const pair='Skinning + Mining'
 const mine=patch=>simulate(r,{...defaults(r),profession:pair,...patch},snap.values,snap.sales)
 const run=mine({runProfession:pair,runKills:60,runVeins:3,runMinutes:30,competition:100,availability:0})
 assert.ok(run.timed)
 assert.equal(run.kills,120)
 assert.equal(run.veins,6)
 assert.equal(run.harvests,6)
 const amount=(result,id)=>result.items.find(i=>i.id===id&&i.source==='Mining').qty
 for(const [id,units] of [[248815,.8852],[10620,.8456],[12365,.6721],[248819,.0287]]){
  assert.ok(traded.includes(id)&&snap.values[id]>0)
  assert.ok(Math.abs(amount(run,id)-6*3*units)<1e-8)
 }
 assert.ok(!run.items.some(i=>i.id===12363)) // Arcane Crystal belongs to Rich Thorium
 assert.ok(run.options.filter(o=>o.name!==pair).every(o=>!o.timed&&o.kills===0))
 assert.equal(amount(mine({...run.c,units:{248815:2}}),248815),12)
 assert.ok(Math.abs(amount(mine({...run.c,taps:1}),248815)-6*.8852)<1e-8)
 assert.equal(amount(mine({...run.c,runVeins:0}),248819),0)
 const zero=mine({availability:0})
 assert.equal(zero.total,zero.options.find(o=>o.name==='Skinning').total)
 const normal=mine({})
 assert.equal(normal.veins,normal.harvests)
 assert.ok(normal.kills<normal.options.find(o=>o.name==='Skinning').kills)
 assert.ok(Math.abs(normal.total-normal.items.reduce((sum,i)=>sum+i.gold,normal.cash))<1e-8)
}
const recorded=(r,kills,patch={})=>simulate(r,{...defaults(r),profession:'Skinning',runProfession:'Skinning',runKills:kills,runMinutes:30,...patch},hyjalPrices.values,hyjalPrices.sales)
assert.equal(restoreSettings(hyjal,{seconds:53}).seconds,13)
assert.equal(restoreSettings(hyjal,{seconds:17}).seconds,17)
for(const r of [chimera,cradle]){
 const calc=simulate(r,{...defaults(r),profession:'Skinning'},hyjalPrices.values,hyjalPrices.sales)
 assert.equal(calc.profession,'Skinning')
 const threshold=calc.paceForGoal(30)
 assert.ok(recorded(r,threshold,{runMinutes:60}).total>=30)
 assert.ok(recorded(r,threshold-1,{runMinutes:60}).total<30)
 const measured=recorded(r,60,{competition:100,seconds:3600,skin:60})
 assert.equal(measured.kills,120)
 assert.equal(measured.total,recorded(r,60).total)
 assert.equal(measured.options.find(p=>p.name==='None').kills,0)
 assert.ok(measured.timed)
}
assert.equal(recorded(chimera,60).total.toFixed(2),'30.95')
assert.equal(recorded(cradle,105).total.toFixed(2),'30.03')
const units=(r,n,id,patch={})=>recorded(r,n,patch).items.find(i=>i.id===id)?.qty??0
assert.equal(units(chimera,50,248825),69.04)
assert.equal(units(cradle,50,5471,{stagShare:0}),0)
assert.equal(units(cradle,50,3712,{stagShare:100}),0)
assert.equal(units(cradle,50,5471),59.02/2)
assert.equal(units(cradle,50,248825,{rates:{Skinning248825:17}}),17)
const req=new Request('https://example.test/api/prices?market=EU-PvP-Horde')
const actual=globalThis.fetch
try{
 let requests=[]
 const kodo=routes.find(r=>r.id==='desolace')
 const run=(settings,history)=>simulate(kodo,{...defaults(kodo),profession:'None',...settings},{12204:9000},{12204:history})
 const meat=x=>x.items.find(i=>i.id===12204)
 const stats={rate:.8,avg:500,daily:20}
 assert.equal(meat(run({},stats)).price,500)
 assert.equal(meat(run({listing:true},stats)).each,8550)
 assert.equal(meat(run({fee:100},stats)).each,112)
 assert.equal(meat(run({},{...stats,daily:0})).each,112)
 assert.equal(meat(run({competition:100},stats)).gold,0)
 assert.equal(meat(run({},stats)).sold,2)
 assert.equal(meat(run({hours:4},stats)).sold,.5)
 assert.equal(meat(run({},{...stats,daily:0})).sold,0)
 assert.ok(run({},stats).total<run({listing:true},stats).total)
 assert.equal(run({listing:true},stats).total,run({listing:true},stats).listedTotal)
 for(const route of routes){
  const a=simulate(route,defaults(route),snap.values,snap.sales)
  for(const choice of a.options)assert.ok(choice.total<=choice.listedTotal+1e-8)
 }
 globalThis.fetch=async (url,init)=>{
  assert.equal(init.redirect,'manual')
  requests.push(url)
  if(url.includes('umbralmarket'))return new Response('down',{status:503})
  if(url.includes('oauth'))return Response.json({access_token:'test',expires_in:3600})
  assert.equal(init.headers.Authorization,'Bearer test')
  return Response.json({auctions:[...traded.filter(id=>id!==15417).map(id=>({item:{id},unit_price:800,quantity:9})),{item:{id:15417},unit_price:17000},{item:{id:15417},unit_price:12000}]})
 }
 const snapshot=await (await prices(req,{BLIZZARD_CLIENT_ID:'sample',BLIZZARD_CLIENT_SECRET:'sample'})).json()
 assert.equal(snapshot.values[15417],12000)
 assert.equal(snapshot.source,'Blizzard')
 assert.equal(requests.find(s=>s.includes("api.blizzard.com")),'https://eu.api.blizzard.com/data/wow/ruleset/1/auctions/113/commodities?namespace=dynamic-forever-eu')
 assert.equal(snapshot.connection,'direct')
 assert.ok(!JSON.stringify(snapshot).includes('sample'))
 const feed={fields:['id','minp','bkey'],rows:traded.map(id=>[id,500,'']),ts:Math.floor(Date.now()/1000)}
 assert.throws(()=>parseFeed({...feed,ts:1},'test'))
 assert.throws(()=>parseFeed({...feed,rows:feed.rows.slice(0,1)},'test'))
 globalThis.fetch=async url=>url.includes('umbralmarket')?Response.json(feed):new Response('Down',{status:503})
 const fallback=await (await prices(new Request('https://example.test/api/prices?market=EU-RP-Alliance'),{BLIZZARD_CLIENT_ID:'sample',BLIZZARD_CLIENT_SECRET:'sample'})).json()
 assert.equal(fallback.connection,'failed')
 assert.equal(fallback.source,'Umbral Market')
 assert.equal((await prices(new Request('https://example.test/api/prices?market=bogus'),{})).status,400)
}finally{globalThis.fetch=actual}
if(process.argv.includes('--feed')){
 const eu=await (await prices(new Request('https://example.test/api/prices?market=EU-Normal-Horde'),{})).json()
 assert.ok(Object.keys(eu.values).length>=28)
 assert.ok(eu.sales[8170].daily>0)
 console.log(eu.key,eu.source,new Date(eu.ts*1000),Object.keys(eu.values).length)
}
console.log('Checks passed')
