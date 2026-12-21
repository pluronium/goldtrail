import catalog from './dungeons.json'
import data from './data.json'
import type {Market, Rates} from './market'
import {saleValue,vendors} from './model'

type Point=[number,number]
export type Boss={id:number,name:string,pin?:Point,optional?:boolean,loot:[number,string,number,number][]}
export type Run={
 key:string,slug:string,name:string,short:string,x:number,y:number,location:string,continent:string,
 fresh:boolean,wing:string,level:string,minutes:number,mobs:number,coin:number,sample:string,
 goods:[number,number,string][],map:string,w:number,h:number,entry?:Point,bosses:Boss[]
}
export const runs=catalog as unknown as Run[]
export const itemName:Record<number,string>=Object.fromEntries(data.itemFacts.map(f=>[f[0],String(f[3]).replaceAll('_',' ')]))
export const label=(r:Run)=>r.name+(r.wing?' · '+r.wing:'')
export const skills=(r:Run)=>[...new Set(r.goods.map(g=>g[2]).filter(s=>s!=='Loot'))]
export function defaults(r:Run){
 return {players:r.wing==='Upper'?10:5,minutes:r.minutes,mobs:r.mobs,coin:r.coin,cost:0,
  skipped:r.bosses.filter(b=>b.optional).map(b=>b.id),professions:[] as string[],units:{} as Rates,share:false}
}
export type Plan=ReturnType<typeof defaults>
export function drops(b:Boss){
 const denominator=Math.max(100,b.loot.reduce((sum,row)=>sum+row[2],0))
 return b.loot.map(([id,name,pct,copper])=>({id,name,pct,copper,gold:copper*pct/denominator/10000}))
}
export function estimate(r:Run,p:Plan,m:Market,listing:boolean){
 const players=Math.max(1,p.players)
 const encounters=r.bosses.map(b=>{
  const active=!p.skipped.includes(b.id)
  const gold=drops(b).reduce((s,t)=>s+t.gold,0)/players
  return {b,active,gold}
 })
 const gear=encounters.reduce((s,t)=>s+(t.active?t.gold:0),0)
 const cash=p.mobs*p.coin/10000/players
 const items=r.goods.map(([id,base,skill])=>{
  const gathering=skill!=='Loot'
  const active=!gathering||p.professions.includes(skill)
  const qty=(p.units[id]??base)*(skill==='Mining'||skill==='Herbalism'?1:p.mobs/r.mobs)
  const ask=m.values[id]||0
  const {each,soldFraction}=saleValue(ask,vendors[id],m.sales?.[id],qty,{listing,fee:5,demand:10})
  const gross=qty*each/10000
  return {id,skill,gathering,active,qty,each,ask,soldFraction,gross,gold:gross/(gathering&&!p.share?1:players)}
 })
 const loot=items.reduce((s,t)=>s+(t.gathering?0:t.gold),0)
 const gathered=items.reduce((s,t)=>s+(t.active&&t.gathering?t.gold:0),0)
 const group=(cash+gear)*players+items.reduce((sum,i)=>sum+(i.active?i.gross:0),0)
 const net=cash+gear+loot+gathered-p.cost
 return {r,p,gear,cash,loot,gathered,group,net,hourly:net*Math.min(5,60/Math.max(1,p.minutes)),encounters,items}
}
export type Estimate=ReturnType<typeof estimate>
