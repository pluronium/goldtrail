import data from './data.json'
import hunts from './hunts.json'
import {survey,mapFor,type Gather} from './path'
import type {Rates,Sales} from './market'
export type Drop=[number,string,number,number]
export type Route=Omit<typeof data.routes[number],'drops'|'skinning'|'mining'|'herbalism'> & {key:string,secondTarget?:{drops:Drop[],skinning:Drop[]},drops:Drop[],skinning:Drop[],mining:Gather[],herbalism:Gather[]}
// Yield is measured per kill, including the chance of seeing each target on a mixed loop.
export function weightedLoot(r:Route,kind:'drops'|'skinning',stagShare:number):Drop[]{
 if(!r.secondTarget)return r[kind]
 const rows=new Map<number,Drop>()
 for(const [table,share] of [[r[kind],stagShare],[r.secondTarget[kind],100-stagShare]] as const){
  for(const [id,label,rate,stack] of table){
   const previous=rows.get(id)?.[2]||0
   rows.set(id,[id,label,previous+rate*share/100,stack])
  }
 }
 return [...rows.values()].map(([id,label,rate,stack])=>[id,label,Math.round(rate*10000)/10000,stack])
}
// Original route keys preserve saved routes and player overrides.
export const routes=[...data.routes.map(r=>({...r,key:r.id})),...hunts.routes] as Route[]
const geometry=Object.fromEntries(routes.map(r=>[r.key,survey(r.id,r.herbalism,r.key)]))
export const targets=(r:Route)=>[...new Set(mapFor(r.id,r.key).mobs.map(p=>p[2]))]
for(const route of routes){
 const geo=geometry[route.key]
 route.mining=geo.Mining.resources
 route.herbalism=route.herbalism.filter(([id])=>geo.Herbalism.counts[id])
}
export const vendors:Rates=Object.fromEntries(data.itemFacts.map(f=>[f[0],f[1]]))
export const vendorOnly=new Set(data.itemFacts.filter(f=>!f[2]).map(f=>Number(f[0])))
export const professions=['Skinning','Mining','Herbalism','None'] as const
export const builds=[...professions,'Skinning + Mining','Skinning + Herbalism','Mining + Herbalism'] as const
export type Profession=typeof builds[number]
export const skills=(name:string)=>professions.filter(p=>p!=='None'&&name.includes(p))
export function toggleSkill(name:string,p:string):Profession{
 const next=skills(name)
 const label=professions.filter(x=>x!=='None'&&(x===p?!name.includes(x):next.includes(x))).join(' + ')
 return builds.find(b=>b===label)||'None'
}
export type Config={taps:number,runVeins:number,runKills:number,runMinutes:number,runProfession:Profession|'Auto',stagShare:number,seconds:number,respawn:number,spawns:number,competition:number,gather:number,fee:number,hours:number,profession:Profession|'Best',
 speed:number,terrain:number,availability:number,herbMinutes:number,oreMinutes:number,harvest:number,skin:number,demand:number,listing:boolean,units:Rates,rates:Record<string,number>}
// Level 60 solo working assumptions. Movement and profession time are budgeted separately.
function combatTime(r:Route){
 if(r.key==='hyjal-249490'||r.key==='hyjal-cradle')return r.seconds
 if(r.key==='ungoro')return 50
 if(r.key==='burning'||r.key==='winterspring-7428'||r.key==='azshara-6148')return 35
 const level=parseInt(r.level)
 return level>=58?16:level>=55?13:level>=50?11:level>=45?9:level>=40?7:5
}
export const defaults=(r:Route):Config=>({
 taps:3,runVeins:0,runKills:0,runMinutes:60,runProfession:'Auto',stagShare:50,
 seconds:combatTime(r),respawn:r.respawn,spawns:r.spawns,
 competition:0,gather:100,fee:5,hours:1,profession:'Best',speed:7,terrain:115,availability:25,
 herbMinutes:20,oreMinutes:20,harvest:6,skin:3,demand:10,listing:false,units:{},rates:{}
})
export function restoreSettings(r:Route,saved:Config):Config{
 const start=defaults(r)
 const previous=Math.max(5,Math.round(r.seconds-geometry[r.key].yards*1.15/7/r.spawns))
 const useDefault=saved.runProfession===undefined&&saved.seconds===previous
 return {...start,...saved,seconds:useDefault?start.seconds:saved.seconds}
}
export function simulate(r:Route,input:Config,prices:Rates,sales:Sales={}){
 const c={...defaults(r),...input}
 const drops=weightedLoot(r,'drops',c.stagShare),skins=weightedLoot(r,'skinning',c.stagShare)
 const geo=geometry[r.key],share=1-c.competition/100
 const yards=geo.yards*c.terrain/100
 const travel=yards/c.speed
 function scenario(name:Profession){
  const skinning=name.includes('Skinning')
  const perKill=c.seconds+(skinning?c.skin:0)
  const groups=(['Mining','Herbalism'] as const).filter(p=>name.includes(p)).map(p=>{
   const nodes=geo[p],resource=p==='Mining'?r.mining:r.herbalism
   const capacity=nodes.count*(c.gather>0?c.availability/100:0)
   const refresh=60*(p==='Mining'?c.oreMinutes:c.herbMinutes)
   const detour=nodes.detour*c.terrain/100
   const stops=(lap:number)=>Math.min(1,lap/refresh)*capacity*share
   return {p,nodes,resource,capacity,detour,stops,time:c.harvest+detour/c.speed}
  })
  // Solve a steady-state time budget. A lap can never harvest more than one
  // spawn per active site, or exceed either timer's replenishment rate.
  const fights=(lap:number)=>Math.min(1,lap/(60*c.respawn))*c.spawns*share
  let low=travel,high=travel+c.spawns*perKill+groups.reduce((a,g)=>a+g.capacity*g.time,0)
  for(let i=0;i<42;i++){
   const t=(low+high)/2
   if(travel+fights(t)*perKill+groups.reduce((a,g)=>a+g.stops(t)*g.time,0)>t)low=t
   else high=t
  }
  // A timed kill count includes movement, player competition and any skinning.
  // It applies only to the recorded profession. Other scenarios remain simulated.
  const timed=c.runProfession===name&&c.runMinutes>0&&(!groups.length||name==='Skinning + Mining')
  // Both counts in a timed run already include competition, travel and detours.
  const perHour=(g:typeof groups[number])=>timed?c.runVeins*60/c.runMinutes:g.stops(high)*3600/high
  const lap=high,laps=3600/lap,kills=timed?c.runKills*60/c.runMinutes:fights(lap)*laps,harvests=groups.reduce((a,g)=>a+perHour(g),0)
  function loot(drop:Drop|Gather,source:string,group?:typeof groups[number]){
   const [id,name,baseRate,stack]=drop
   const rate=stack===undefined?baseRate:c.rates[source+id]??baseRate
   const nodes=group?.nodes,sites=nodes?.counts[id]||0
   const units=c.units[id]??(source==='Mining'?rate*c.taps:rate)
   const qty=stack!==undefined?kills*rate/100*stack:(group?perHour(group):0)*sites/(nodes?.count||1)*units*c.gather/100
   const ah=prices[id]||0,merchant=vendors[id]||0
   const origin=c.rates[source+id]!=null?'Custom':source==='Drop'?(r.foreverDrops.includes(id)?'Forever':'Estimate'):source==='Skinning'?(r.skinSample?'Forever':'Estimate'):source==='Mining'?(c.units[id]!=null?'Custom':'Forever'):'Map'
   return {id,name,rate,stack,source,qty,sites,units,ah,merchant,origin}
  }
  const raw=[...drops.map(d=>loot(d,'Drop')),...(skinning?skins.map(d=>loot(d,'Skinning')):[]),...groups.flatMap(g=>g.resource.map(d=>loot(d,g.p,g)))]
  const volumes:Rates={}
  for(const row of raw)volumes[row.id]=(volumes[row.id]||0)+row.qty
  function valueAt(scale:number){
   return raw.map(row=>{
   const qty=row.qty*scale
   const {id,ah,merchant}=row
   const history=sales[id],unpriced=!ah&&!vendorOnly.has(id)
   const ask=vendorOnly.has(id)?0:ah
   const {price,vendor,each,soldFraction}=saleValue(ask,merchant,history,(volumes[id]*scale||1)*c.hours,c)
   const sold=qty*soldFraction
   const gold=qty*each/10000
   const listedGold=qty*Math.max(merchant,ask*(1-c.fee/100))/10000
   return {...row,qty,each,perDrop:row.stack===undefined?null:each*row.stack,price:vendor?merchant:price,history,unpriced,vendor,sold,gold,listedGold}
  })
  }
  const valued=valueAt(1)
  const cash=kills*r.coin/10000
  // Reapply the session-wide demand cap at each candidate pace.
  function paceForGoal(goal:number){
   if(!kills||groups.length)return null
   const projected=(n:number)=>valueAt(n/kills).reduce((sum,i)=>sum+i.gold,n*r.coin/10000)
   let a=0,b=3600
   if(projected(b)<goal)return null
   while(b-a>1){
    const mid=Math.floor((a+b)/2)
    if(projected(mid)<goal)a=mid
    else b=mid
   }
   return b
  }
  const base=valued.slice(0,drops.length),items=valued.slice(drops.length)
  const subtotal=base.reduce((a,b)=>a+b.gold,cash)
  const added=items.reduce((a,b)=>a+b.gold,0)
  const listedTotal=valued.reduce((a,b)=>a+b.listedGold,cash)
  const veins=groups.filter(g=>g.p==='Mining').reduce((a,g)=>a+perHour(g),0)
  return {name,items,timed,veins,paceForGoal,added,total:subtotal+added,base,cash,kills,lap,laps,harvests,listedTotal,sites:groups.reduce((a,g)=>a+g.nodes.count,0),
    distance:yards+groups.reduce((a,g)=>a+g.stops(lap)*g.detour,0)}
 }
 const options=builds.filter(b=>skills(b).every(p=>p==='Mining'?r.mining.length:p==='Herbalism'?r.herbalism.length:skins.length)).map(scenario).sort((a,b)=>b.total-a.total)
 const current=options.find(p=>p.name===c.profession)||options[0]
 return {...current,r,c,options,profession:current.name,items:[...current.base,...current.items].sort((a,b)=>b.gold-a.gold)}
}
export type Result=ReturnType<typeof simulate>

export function saleValue(ask:number,merchant:number,history:Sales[number]|undefined,volume:number,c:Pick<Config,"listing"|"fee"|"demand">){
   const price=c.listing?ask:Math.min(ask,history?.avg??history?.median??ask)
   const net=price*(1-c.fee/100)
   const vendor=net<=merchant
   const cap=history?.daily==null?Infinity:history.daily*c.demand/100
   const fraction=c.listing?1:Math.min(history?.rate??0.5,cap/(volume||1))
   const soldFraction=vendor?0:fraction
   const each=soldFraction*net+(1-soldFraction)*merchant
   return {price,vendor,each,soldFraction}
}
