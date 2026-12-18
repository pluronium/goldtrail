import atlas from './locations.json'
import hunts from './hunts.json'
import widths from './widths.json'
export type Pin=[number,number,string]
type Layer={loop:Pin[],ore:Pin[],herbs:Pin[],mobs:Pin[]}
export const corridor={mobs:3.4,ore:3.2,herbs:3.2}
const gap=(x:number,y:number,a:number,b:number)=>Math.hypot(x-a,(y-b)*2/3)
export function distanceToTrack([x,y]:Pin,track:Pin[]){
 return Math.min(...track.map(([a,b],i)=>{
  const [c,d]=track[(i+1)%track.length],dx=c-a,dy=(d-b)*2/3
  const u=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*2/3*dy)/(dx*dx+dy*dy||1)))
  return gap(x,y,a+u*dx,b+u*(d-b))
 }))
}
export type Gather=[number,string,number]
export function mapFor(id:string,key:string){
 const zone=(atlas as unknown as Record<string,Layer>)[id]
 const track=(hunts.maps as unknown as Record<string,Pick<Layer,'loop'|'mobs'>>)[key]
 return track?{...zone,...track}:zone
}
export function survey(id:string,herbs:Gather[],ore:Gather[],key=id){
 const area=mapFor(id,key)
 const scale=widths[id as keyof typeof widths]/100
 const yards=area.loop.reduce((d,[x,y],i)=>{
  const [a,b]=area.loop[(i+1)%area.loop.length]
  return d+gap(x,y,a,b)*scale
 },0)
 function nodes(kind:'ore'|'herbs',goods:Gather[]){
  // Nearby alternative spawns share a stop. Split the opportunity across resource types.
  const stops:{pt:Pin,offset:number,ids:Set<number>}[]=[]
  const candidates=area[kind].map(pt=>({pt,offset:distanceToTrack(pt,area.loop)}))
    .filter(({offset})=>offset<=corridor[kind]).sort((a,b)=>a.offset-b.offset)
  for(const {pt,offset} of candidates){
   const item=goods.find(([,name])=>pt[2].includes(name.replace(/ Ore$/,'')))
   if(!item)continue
   let stop=stops.find(s=>scale*gap(s.pt[0],s.pt[1],pt[0],pt[1])<30)
   if(!stop){stop={pt,offset:offset*scale,ids:new Set<number>()};stops.push(stop)}
   stop.ids.add(item[0])
  }
  const counts:Record<number,number>={}
  let detour=0
  for(const s of stops){
   detour+=s.offset*2
   for(const id of s.ids)counts[id]=(counts[id]||0)+1/s.ids.size
  }
  return {count:stops.length,counts,detour:detour/(stops.length||1)}
 }
 return {yards,Herbalism:nodes('herbs',herbs),Mining:nodes('ore',ore)}
}
