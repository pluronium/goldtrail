import {useState,useRef,type CSSProperties,type ReactNode} from 'react'
import {PawPrint,Skull,Flame,Wind,Mountain,Bird,TreeDeciduous,Bone,Trees,Cat,Shell,TreePine,Bug,Plus,Minus,Scan,Maximize,Minimize,MountainSnow} from 'lucide-react'
import type {Result} from '../lib/model'
export const areas=['Kalimdor','Eastern Kingdoms']
const places:Record<string,[number,number,number,typeof Skull]>={
 winterspring:[34,10,1,MountainSnow],felwood:[15,11,2,TreePine],ungoro:[24,68,0,PawPrint],tanaris:[37,82,3,Shell],
 silithus:[15,82,15,Bug],hyjal:[23,28,14,Mountain],azshara:[41,35,8,Bird],desolace:[12,40,10,Bone],feralas:[12,55,9,TreeDeciduous],
 western:[63,9,11,Trees],badlands:[85,44,12,Mountain],stranglethorn:[66,81,13,Cat],
 plaguelands:[86,11,4,Skull],arathi:[69,27,5,Wind],burning:[68,54,6,Flame],blasted:[86,65,7,Bug]
}
export function continent(id:string){const p=places[id][2];return areas[+((p>=4&&p<8)||(p>=11&&p<=13))]}
export function art(id:string):CSSProperties{
 const pos=places[id][2]
 if(id==='silithus')return {backgroundImage:'url(./zones/silithus.jpg)',backgroundSize:'cover',backgroundPosition:'center 34%'}
 if(id==='hyjal')return {backgroundImage:'url(./hyjal.webp)',backgroundSize:'cover',backgroundPosition:'center 42%'}
 if(pos>=8)return {backgroundImage:'url(./art3.webp)',backgroundPosition:'center '+((pos-8)*20)+'%',backgroundSize:'auto 603%'}
 return {backgroundImage:'url(./art'+(pos<4?1:2)+'.webp)',backgroundPosition:'center '+(pos%4*100/3)+'%'}
}
export function NumberGold({amount,digits=1}:{amount:number,digits?:number}){
 return <span className="gold">{amount.toFixed(digits)}<span className="unit">g</span><span className="hour">/hr</span></span>
}
export function Atlas({list,current,choose,area}:{list:Result[],current:string,choose:(id:string)=>void,area:string}){
 return <WorldMap focus={[places[current][0],places[current][1]]} empty={!list.length?"No matching zones in "+area+".":""} render={(moved,close)=>list.map(({r,total})=>{
 const [x,y,,Symbol]=places[r.id]
 return <button key={r.id} data-zone={r.id} className={'marker '+(current===r.id?'selected':'')} style={{left:x+'%',top:y+'%'}} aria-pressed={current===r.id} onClick={e=>{if(!moved.current||!e.detail){choose(r.id);close()}}}>
 <span className="medallion"><Symbol size={19} strokeWidth={2.2}/></span>
 <span className="flag"><span>{r.zone}</span><NumberGold amount={total}/></span></button>})}/>
}
export function WorldMap({focus,empty,render}:{focus:number[],empty:string,render:(moved:{current:boolean},close:()=>void)=>ReactNode}){
 const [view,setView]=useState({x:0,y:0,s:1})
 const [large,setLarge]=useState(false)
 const drag=useRef<{x:number,y:number,prev:typeof view}|null>(null)
 const moved=useRef(false)
 const s=view.s
 function bound(x:number,m:number){return Math.max(-m,Math.min(x,m))}
 function zoom(s2:number){
  const next=Math.min(3,Math.max(1,s2)),m=(next-1)*50
  const [x,y]=focus
  setView({s:next,x:bound(s===1?(50-x)*next:view.x*next/s,m),y:bound(s===1?(50-y)*next:view.y*next/s,m)})
 }
 return <div className={'atlas'+(large?' enlarged':'')} onKeyDown={e=>{if(e.key==='Escape')setLarge(false)}}>
 <div className="map-window" style={{touchAction:s===1?'pan-y':'none',cursor:s===1?'default':'grab'}}
 onPointerDown={e=>{moved.current=false;if(s===1)return;drag.current={x:e.clientX,y:e.clientY,prev:view}}}
 onPointerMove={e=>{if(!drag.current||!e.buttons)return
 const {x,y,prev}=drag.current,dx=e.clientX-x,dy=e.clientY-y,m=(s-1)*50
 if(Math.abs(dx)+Math.abs(dy)>4){
  moved.current=true;e.currentTarget.setPointerCapture(e.pointerId)
  setView({s,x:bound(prev.x+100*dx/e.currentTarget.clientWidth,m),y:bound(prev.y+100*dy/e.currentTarget.clientHeight,m)})
 }}}
 onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 <div className={s===1?"world overview":"world"} style={{width:s*100+'%',height:s*100+'%',left:(50-s*50+view.x)+'%',top:(50-s*50+view.y)+'%'}}>
 <span className="land west">Kalimdor</span><span className="land east">Eastern Kingdoms</span>
 <span className="sea">The Great Sea</span>
 {render(moved,()=>setLarge(false))}
 </div></div>
 <div className="zoombar"><button disabled={s>=3} aria-label="Zoom in" onClick={()=>zoom(s+.5)}><Plus/></button><button aria-label="Zoom out" disabled={s===1} onClick={()=>zoom(s-.5)}><Minus/></button></div>
 <button className="expand" aria-label={large?'Exit full screen':'Expand map'} onClick={()=>setLarge(!large)}>{large?<Minimize/>:<Maximize/>}</button>
 {s>1&&<button className="fit" onClick={()=>zoom(1)} aria-label="Reset zoom"><Scan/></button>}
 <div className="rose"><span>N</span><img width={55} height={55} alt="" src="./favicon.svg"/></div>
 {empty&&<div className="empty-map">{empty}</div>}
 </div>
}
