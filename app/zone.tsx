import {useEffect,useRef,useState,useMemo} from 'react'
import {Globe2,ChevronDown,ChevronLeft,ChevronRight,Scan,Maximize,Minimize,Leaf,Pickaxe,Skull,Plus,Minus,Route as PathIcon,Copy,Check,X,MapPinned} from 'lucide-react'
import type {Result} from '../lib/model'
import {corridor,distanceToTrack,mapFor} from '../lib/path'
import {NumberGold} from './atlas'

type Pin=[number,number,string]
type Kind='mobs'|'herbs'|'ore'
type View={cx:number,cy:number,z:number}
const glyphs={mobs:Skull,herbs:Leaf,ore:Pickaxe,loop:PathIcon}
const labels={loop:'Route',mobs:'Spawns',herbs:'Herbs',ore:'Ore'}
const format=([x,y]:Pin)=>x.toFixed(1)+', '+y.toFixed(1)
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
function bounds(loop:Pin[],w:number,h:number):View{
 const xs=loop.map(p=>p[0]),ys=loop.map(p=>p[1])
 const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys)
 const scale=Math.min((w-90)/(x2-x1),(h-100)*1.5/(y2-y1))
 return {cx:(x1+x2)/2,cy:(y1+y2)/2,z:clamp(scale*100/Math.min(w,h*1.5),1,clamp(4800/w,6.5,12))}
}
function constrain(v:View,w:number,h:number){
 const z=clamp(v.z,1,24)
 const k=Math.min(w,h*1.5)*z/100
 const dx=Math.min(50,w/k/2),dy=Math.min(50,h/k*.75)
 return {z,cx:clamp(v.cx,dx,100-dx),cy:clamp(v.cy,dy,100-dy)}
}
type Site={pt:Pin,kind:Kind,near:number}
type Display={p:Site,x:number,y:number,points:Site[]}
type Props={sim:Result,options:Result[],variants:Result[],exit:()=>void,choose:(id:string)=>void,changeRoute:(key:string)=>void}
export function ZoneMap(props:Props){
 const [full,maximize]=useState(false)
 return <RouteMap {...props} key={props.sim.r.key} full={full} maximize={maximize}/>
}
function RouteMap({sim,options,variants,exit,choose,changeRoute,full,maximize}:Props&{full:boolean,maximize:(v:boolean)=>void}){
 const {r,total}=sim
 const loc=useMemo(()=>mapFor(r.id,r.key),[r.id,r.key])
 const {loop}=loc
 const [layers,toggle]=useState({loop:true,mobs:true,herbs:true,ore:true})
 const [step,go]=useState(0)
 const [stack,stacked]=useState<Site[]>([])
 const [selected,pick]=useState<Site|null>(null)
 const [hover,tip]=useState<Display|null>(null)
 const [all,showAll]=useState(false)
 const [copied,copyState]=useState('')
 const [coords,cursor]=useState('')
 const viewport=useRef<HTMLDivElement>(null)
 const [{w,h},resize]=useState({w:800,h:510})
 const [view,move]=useState<View|null>(null)
 const drag=useRef<{x:number,y:number,view:View}|null>(null)
 const dragged=useRef(false)
 const initial=bounds(loop,w,h)
 const camera=constrain(view||(all?{cx:50,cy:50,z:1}:initial),w,h)
 const {cx,cy,z}=camera
 const k=Math.min(w,h*1.5)*z/100
 const left=w/2-cx*k,top=h/2-cy*k/1.5
 const px=(x:number)=>left+x*k,py=(y:number)=>top+y*k/1.5
 const sites=useMemo(()=>{
  const found:Site[]=[]
  for(const kind of ['mobs','herbs','ore'] as Kind[]){
   const grouped=new Map<string,Pin>()
   for(const [x,y,name] of loc[kind]){
    const key=x+','+y,prev=grouped.get(key)
    if(prev){if(!prev[2].split(' / ').includes(name))prev[2]+=' / '+name}
    else grouped.set(key,[x,y,name])
   }
   for(const pt of grouped.values())found.push({pt,kind,near:distanceToTrack(pt,loop)})
  }
  return found.sort((a,b)=>Number(b.kind==='mobs')-Number(a.kind==='mobs')||a.near-b.near)
 },[loc,loop])
 useEffect(()=>{
  const el=viewport.current!
  const observer=new ResizeObserver(()=>resize({w:el.clientWidth,h:el.clientHeight}))
  observer.observe(el)
  function escape(e:KeyboardEvent){if(e.key==='Escape'&&!document.querySelector('dialog')){if(full)maximize(false);else exit()}}
  window.addEventListener('keydown',escape)
  return ()=>{observer.disconnect();window.removeEventListener('keydown',escape)}
 },[full,exit])
 const visible=useMemo(()=>{
  const pins:Display[]=[]
  for(const p of sites){
   if(!layers[p.kind]||(!all&&p.near>corridor[p.kind]))continue
   const x=left+p.pt[0]*k,y=top+p.pt[1]*k/1.5
   if(x < -8||x>w+8||y < -8||y>h+8)continue
   const spacing=all&&z<=2?19:p.kind==='mobs'?30:42
   const match=pins.find(b=>b.p.kind===p.kind&&Math.abs(x-b.x)<spacing&&Math.hypot(x-b.x,y-b.y)<spacing)
    ||pins.find(b=>Math.hypot(x-b.x,y-b.y)<23)
   if(match){match.points.push(p);continue}
   pins.push({p,x,y,points:[p]})
  }
  return pins
 },[sites,layers,all,w,h,k,left,top,z])
 const stops=loop.map(([x,y])=>({x:px(x),y:py(y)}))
 const occupied:{x:number,y:number}[]=[]
 const badges=stops.map(({x,y})=>{
  const possible=[-90,-45,0,45,90,135,180,225].map(a=>{
   const bx=x+Math.cos(a*Math.PI/180)*29,by=y+Math.sin(a*Math.PI/180)*29
   const dist=(v:{x:number,y:number})=>Math.hypot(v.x-bx,v.y-by)
   const rating=Math.min(32,...occupied.map(dist),...visible.map(dist),...stops.map(dist))-(bx<14||by<14||bx>w-14||by>h-14?60:0)
   return {x:bx,y:by,rating}
  })
  const pt=possible.sort((a,b)=>b.rating-a.rating)[0]
  occupied.push(pt)
  return pt
 })
 const active=selected?.pt||loop[step]
 function cycleSite(sign:number){
  if(!selected)return
  const next=stack[(stack.indexOf(selected)+sign+stack.length)%stack.length]
  pick(next);copyState('')
  move(constrain({cx:next.pt[0],cy:next.pt[1],z},w,h))
 }
 function zoom(ratio:number){move(constrain({cx,cy,z:z*ratio},w,h));tip(null)}
 function refit(whole=false){showAll(whole);move(null);tip(null);pick(null)}
 function advance(i:number){
  i=(i+loop.length)%loop.length
  go(i);pick(null);tip(null);copyState('')
  if(!layers.loop)toggle({...layers,loop:true})
  const {x,y}=stops[i]
  if(x<50||y<48||x>w-50||y>h-48)move(constrain({z,cx:loop[i][0],cy:loop[i][1]},w,h))
 }
 function selectPin(d:Display){
  if(dragged.current)return
  pick(d.p);stacked(d.points);tip(null);copyState('')
  if(d.points.length>1&&z<24)move(constrain({cx:d.p.pt[0],cy:d.p.pt[1],z:z*1.8},w,h))
 }
 async function copy(){
  const text=(selected?[active]:loop).map(p=>'/way '+p[0].toFixed(1)+' '+p[1].toFixed(1)+' '+p[2]).join('\n')
  try{await navigator.clipboard.writeText(text);copyState('Copied');setTimeout(()=>copyState(''),1800)}catch{copyState(text)}
 }
 const halo=hover?Array.from(new Set(hover.points.map(s=>s.pt[2]))).slice(0,3).join(' · '):''
 return <div className={'zone-shell'+(full?' zone-full':'')}>
 <div className="zone-head">
 <button className="world-btn" onClick={exit}><Globe2 size={17}/>World map</button>
 <label className="zone-picker"><select aria-label="Select farming zone" value={r.key} onChange={e=>choose(e.target.value)}>{[...options].sort((a,b)=>a.r.zone.localeCompare(b.r.zone)).map(o=><option key={o.r.id} value={o.r.key}>{o.r.zone}</option>)}</select><ChevronDown size={16}/></label>
 <NumberGold amount={total}/>
 <button className="zone-expand" aria-label={full?'Exit full screen':'Expand map'} onClick={()=>maximize(!full)}>{full?<Minimize/>:<Maximize/>}</button>
 </div>
 <div className="hunt-picker" role="group" aria-label="Farming routes by target">
 {variants.map((v,i)=><button key={v.r.key} aria-pressed={v.r.key===r.key} onClick={()=>changeRoute(v.r.key)}>
 <span className="hunt-label"><span>Route {i+1}</span> · Lv. {v.r.level}</span>
 <strong>{v.r.mob}</strong>
 <NumberGold amount={v.total} digits={2}/>
 </button>)}
 </div>
 <div className="zone-canvas" ref={viewport} aria-label={r.zone+' farming route'} role="region"
 onPointerDown={e=>{dragged.current=false;drag.current={x:e.clientX,y:e.clientY,view:camera}}}
 onPointerMove={e=>{
  const rect=e.currentTarget.getBoundingClientRect(),ax=(e.clientX-rect.left-left)/k,ay=(e.clientY-rect.top-top)*1.5/k
  cursor(ax>=0&&ax<=100&&ay>=0&&ay<=100?ax.toFixed(1)+', '+ay.toFixed(1):'')
  if(!drag.current||!e.buttons)return
  const {x,y,view:start}=drag.current,dx=e.clientX-x,dy=e.clientY-y
  if(Math.hypot(dx,dy)>4){
   e.currentTarget.setPointerCapture(e.pointerId);dragged.current=true;tip(null)
   move(constrain({z,cx:start.cx-dx/k,cy:start.cy-dy*1.5/k},w,h))
  }
 }}
 onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onPointerLeave={()=>{cursor('');tip(null)}}
 onClick={e=>{if(!dragged.current&&e.target===e.currentTarget)pick(null)}}>
 <div className="parchment" style={{left,top,width:100*k,height:100*k/1.5,backgroundImage:'url(./zones/'+r.id+'.jpg)'}}/>
 <svg width={w} height={h} aria-hidden="true" className="trail">
 {layers.loop&&<>
 <polygon points={stops.map(p=>p.x+','+p.y).join(' ')} stroke="#271708da" strokeWidth="6" strokeLinejoin="round" fill="none"/>
 <polygon points={stops.map(p=>p.x+','+p.y).join(' ')} stroke="#ffda67" strokeWidth="3.5" strokeLinejoin="round" strokeDasharray="9 5" fill="none"/>
 {stops.map(({x,y},i)=>{
 const end=stops[(i+1)%stops.length],dx=end.x-x,dy=end.y-y
 return <g key={i}>
 {Math.hypot(dx,dy)>52&&<path d="M -6 -6 L 8 0 -6 6 -3 0 Z" fill="#ffe389" stroke="#402711" strokeWidth="1.4" transform={'translate('+(x+dx*.54)+' '+(y+dy*.54)+') rotate('+(Math.atan2(dy,dx)*180/Math.PI)+')'}/>}
 <line stroke="#2e1c0d" strokeWidth={3} x1={x} y1={y} x2={badges[i].x} y2={badges[i].y}/>
 <line stroke="#ffe293" strokeWidth={1.4} x1={x} y1={y} x2={badges[i].x} y2={badges[i].y}/>
 <circle cx={x} cy={y} r="4.4" fill="#ffd467" stroke="#3d2003"/>
 </g>})}</>}
 </svg>
 {visible.map(d=>{
 const {x,y,p,points}=d,Icon=glyphs[p.kind]
 const chosen=selected===p
 return <button key={p.kind+p.pt[0]+'-'+p.pt[1]} className={'site-pin '+p.kind+(chosen?' pinpoint':'')+(all&&z<2?' distant':'')} style={{left:x,top:y}} aria-label={p.pt[2]+' at '+format(p.pt)+(points.length>1?', '+points.length+' nearby sites':'')} onMouseEnter={()=>tip(d)} onMouseLeave={()=>tip(null)} onFocus={()=>tip(d)} onBlur={()=>tip(null)} onClick={()=>selectPin(d)}>
 <Icon size={13}/>{points.length>1&&<small>{points.length}</small>}</button>})}
 {layers.loop&&badges.map(({x,y},i)=><button key={i} aria-label={'Stop '+(i+1)+', '+loop[i][2]+', '+format(loop[i])} title={loop[i][2]+' · '+format(loop[i])} style={{left:x,top:y}} className={'stop'+(!selected&&step===i?' current-stop':'')} onClick={()=>!dragged.current&&advance(i)}>{i+1}</button>)}
 {hover&&<div className="pin-pop" style={{left:clamp(hover.x,108,w-108),top:hover.y>105?hover.y-19:hover.y+20,transform:hover.y>105?'translate(-50%,-100%)':'translateX(-50%)'}}>{halo}<small>{format(hover.p.pt)}{hover.points.length>1?' · '+hover.points.length+' sites':''}</small></div>}
 <div className="zone-hud" onPointerDown={e=>e.stopPropagation()}>
 <button aria-label="Zoom in" disabled={z>=24} onClick={()=>zoom(1.45)}><Plus/></button>
 <button aria-label="Zoom out" disabled={z<=1} onClick={()=>zoom(.69)}><Minus/></button>
 <button aria-label="Fit route" title="Fit route" onClick={()=>refit()}><Scan/></button></div>
 <button className="whole" onPointerDown={e=>e.stopPropagation()} onClick={()=>refit(!all)}><MapPinned size={15}/>{all?'Fit route':'Whole zone'}</button>
 {coords&&<span className="coords">{coords}</span>}
 </div>
 <div className="layers">{(['loop','mobs','herbs','ore'] as const).map(layer=>{
 const Icon=glyphs[layer]
 return <button className={layer} key={layer} aria-pressed={layers[layer]} onClick={()=>{toggle({...layers,[layer]:!layers[layer]});if(layers[layer]&&layer!=='loop'){
    stacked(stack.filter(site=>site.kind!==layer))
    if(selected?.kind===layer)pick(null)
    copyState('')
   }
   tip(null)}}><Icon size={16}/>{labels[layer]}</button>})}</div>
 <div className="itinerary">
 <div className="details-step">
 <small>{selected?labels[selected.kind]+(stack.length>1?' · Site '+(stack.indexOf(selected)+1)+' of '+stack.length:' · Possible location'):'Stop '+(step+1)+' of '+loop.length+' · Suggested loop'}</small>
 <b>{active[2]} <span>{format(active)}</span></b></div>
 {selected?<div className="turn">{stack.length>1&&<><button aria-label="Previous site" onClick={()=>cycleSite(-1)}><ChevronLeft/></button><button aria-label="Next site" onClick={()=>cycleSite(1)}><ChevronRight/></button></>}<button aria-label="Return to loop" title="Return to loop" onClick={()=>{advance(step);refit()}}><X size={15}/></button></div>:<div className="turn"><button aria-label="Previous stop" onClick={()=>advance(step-1)}><ChevronLeft/></button><button aria-label="Next stop" onClick={()=>advance(step+1)}><ChevronRight/></button></div>}
 <button className="copy" onClick={copy} aria-label={selected?'Copy waypoint':'Copy route'}>{copied==='Copied'?<Check size={16}/>:<Copy size={16}/>}<span>{copied==='Copied'?copied:selected?'Copy pin':'Copy route'}</span></button>
 </div>
 {copied.startsWith('/way')&&<textarea aria-label="Waypoints to copy" onFocus={e=>e.target.select()} readOnly value={copied}/>}
 </div>
}
