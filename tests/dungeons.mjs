import assert from 'node:assert/strict'
import fs from 'node:fs'
import {defaults,drops,estimate,runs,skills,itemName} from '../lib/dungeons.ts'
import {traded} from '../lib/market.ts'
import snap from '../lib/snapshot.json'
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b)
assert.equal(new Set(runs.map(r=>r.slug)).size,28)
assert.equal(new Set(runs.filter(r=>r.fresh).map(r=>r.slug)).size,9)
assert.equal(new Set(runs.map(r=>r.key)).size,35)
const encounters=new Set()
for(const r of runs){
 const p=defaults(r),base=estimate(r,p,snap,false)
 assert(base.net>0 && Number.isFinite(base.hourly))
 near(base.group,base.net*p.players)
 near(estimate(r,{...p,players:1},snap,false).net,base.group)
 near(estimate(r,{...p,minutes:5},snap,false).hourly,base.net*5)
 near(estimate(r,{...p,cost:1.1},snap,false).net,base.net-1.1)
 const skip=estimate(r,{...p,skipped:r.bosses.map(b=>b.id)},snap,false)
 near(skip.gear,0)
 near(skip.net+base.gear,base.net)
 assert.equal(estimate(r,{...p,mobs:0},snap,false).net,base.gear)
 for(const a of [r.slug,'map-'+r.map]){
  const f=fs.readFileSync('public/dungeons/'+a+'.webp')
  assert.equal(f.toString('ascii',8,12),'WEBP')
 }
 for(const b of r.bosses){
  const key=r.slug+'-'+b.id
  assert(!encounters.has(key));encounters.add(key)
  if(b.pin)assert(b.pin.length===2&&b.pin.every(x=>x>=0&&x<=100))
  for(const [id,name,pct,copper] of b.loot)assert(id&&name&&pct>=0&&pct<=100&&copper>=0)
 }
 for(const [id] of r.goods){
  assert(traded.includes(id)&&itemName[id]&&snap.values[id],String(id))
  assert.equal(fs.readFileSync('public/icons/'+id+'.jpg').readUInt16BE(),0xffd8)
 }
 const professions=skills(r).slice(0,2)
 const kept=estimate(r,{...p,professions},snap,false)
 const shared=estimate(r,{...p,professions,share:true},snap,false)
 near(kept.gathered,shared.gathered*p.players)
 near(kept.net,base.net+kept.gathered)
 near(shared.net,shared.group/p.players)
 assert(estimate(r,{...p,professions},snap,true).net>=kept.net-1e-9)
}
const test=runs.find(r=>r.key==='wailing-caverns')
const p={...defaults(test),professions:['Mining','Skinning']}
const calc=(plan)=>estimate(test,plan,{values:{}},false)
const full=calc(p),half=calc({...p,mobs:p.mobs/2})
for(const skill of p.professions){
 const value=x=>x.items.find(i=>i.skill===skill).gold
 assert(value(full)>0)
 near(value(half),value(full)*(skill==='Skinning'?.5:1))
}
near(drops({loot:[[1,'A',80,10000],[2,'B',80,10000]]})[0].gold,.5)
near(drops({loot:[[1,'A',25,10000]]})[0].gold,.25)
console.log('Dungeon checks passed for',runs.length,'runs and',encounters.size,'encounters')
