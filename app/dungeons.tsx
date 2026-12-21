import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,Bookmark,Castle,Check,ChevronDown,ChevronRight,Clock3,DoorOpen,MapPin,Minus,Plus,Search,SlidersHorizontal,Swords,Users} from 'lucide-react'
import {defaults,drops,estimate,itemName,label,runs,skills,type Boss,type Estimate,type Plan,type Run} from '../lib/dungeons'
import type {Market} from '../lib/market'
import {WorldMap} from './atlas'
import {Modal,read,write} from './shared'

const money=(g:number)=>g.toFixed(Math.abs(g)<0.1&&g!==0?4:2)+'g'
const position=([x,y]:number[])=>({left:x+'%',top:y+'%'})
const art=(r:Run)=>({backgroundImage:'url(./dungeons/'+r.slug+'.webp)'})
const normalize=(s:string)=>s.toLowerCase().replace(/['’]/g,'').trim()
const keywords=Object.fromEntries(runs.map(r=>[r.key,normalize([label(r),r.location,r.short,...r.goods.map(g=>itemName[g[0]]),...r.bosses.flatMap(b=>[b.name,...b.loot.map(l=>l[1])])].join(' '))]))
const mean=(log:number[])=>log.reduce((a,b)=>a+b,0)/log.length
function Item({id,children}:{id:number,children:ReactNode}){
 return <a href={'https://www.wowhead.com/forever/item='+id} target="_blank" rel="noreferrer">{children}</a>
}
function Floor({sim,inspect,group}:{sim:Estimate,inspect:(b:Boss)=>void,group:(bs:Boss[])=>void}){
 const {r,encounters}=sim
 const [zoom,set]=useState(1)
 const plan=useRef<HTMLDivElement>(null)
 const [size,resize]=useState([500,500])
 useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>resize([entry.contentRect.width,entry.contentRect.height]))
  observer.observe(plan.current!)
  return ()=>observer.disconnect()
 },[])
 const clusters:Boss[][]=[]
 for(const b of r.bosses){
  const pin=b.pin
  if(!pin)continue
  const near=clusters.find(([first])=>pin.every((n,i)=>Math.abs(n-first.pin![i])*size[i]<2800))
  if(near)near.push(b)
  else clusters.push([b])
 }
 return <><div className="dfloor">
 <div className="dscroll"><div style={{width:zoom*100+'%',height:zoom*100+'%'}} className="dframe">
 <div className="dplan" ref={plan} style={{aspectRatio:r.w/r.h,width:'min(100%, '+100*r.w/r.h+'cqh)'}}>
 <img src={'./dungeons/map-'+r.map+'.webp'} alt={r.name+' floor map'}/>
 {r.entry&&<span className="dentry" style={position(r.entry)} title="Entrance"><DoorOpen size={17}/></span>}
 {clusters.map(bs=>{
  const b=bs[0],names=bs.map(t=>t.name).join(', '),active=encounters.some(e=>e.active&&bs.includes(e.b))
  return <button key={b.id} className={'dpin '+(active?'':'skipped')} style={position(b.pin!)} title={names} aria-label={'Inspect '+names} onClick={()=>bs.length>1?group(bs):inspect(b)}>{bs.length>1?bs.length+'×':b.id}</button>
 })}
 </div></div></div>
 <div className="zoombar"><button disabled={zoom===3} aria-label="Zoom in" onClick={()=>set(zoom+.5)}><Plus/></button><button disabled={zoom===1} aria-label="Zoom out" onClick={()=>set(zoom-.5)}><Minus/></button></div>
 </div><div className="dlegend">{r.entry&&<span><DoorOpen size={15}/> Entrance</span>}<span><i/> Included</span><span><i className="skipped"/> Skipped</span><span>{clusters.some(a=>a.length>1)?'× opens a group of bosses':'Select a boss for loot'}</span></div></>
}
function Amount({title,n,set,min=0,max=10000,step=1}:{title:string,n:number,set:(v:number)=>void,min?:number,max?:number,step?:number}){
 return <label>{title}<input type="number" defaultValue={n} step={step} min={min} max={max} required onChange={e=>{if(e.target.validity.valid)set(e.target.valueAsNumber)}}/></label>
}
function Settings({sim,apply}:{sim:Estimate,apply:(p:Plan)=>void}){
 const {r}=sim
 const [p,change]=useState(sim.p)
 const patch=(v:Partial<Plan>)=>change({...p,...v})
 return <form onSubmit={e=>{e.preventDefault();apply(p)}}>
 <p>{label(r)} · Your share of one clear</p>
 <div className="fieldgrid">
 <Amount title="Players sharing loot" n={p.players} min={1} max={r.wing==='Upper'?10:5} set={players=>patch({players})}/>
 <Amount title="Minutes with reset" n={p.minutes} min={1} max={600} set={minutes=>patch({minutes})}/>
 <Amount title="Non-boss kills" n={p.mobs} max={2000} set={mobs=>patch({mobs})}/>
 <Amount title="Copper per kill" n={p.coin} set={coin=>patch({coin})}/>
 <Amount title="Your costs (g)" n={p.cost} step={.0001} set={cost=>patch({cost})}/>
 </div>
 <h3>Expected item counts</h3>
 <p>Enter group quantities for {r.mobs} non-boss kills. Loot and skins scale with your kill count. Ore and herbs stay fixed per run.</p>
 <div className="fieldgrid">{r.goods.map(([id,n,s])=><Amount key={id} title={itemName[id]+' · '+s} step={.001} n={p.units[id]??n} set={v=>patch({units:{...p.units,[id]:v}})}/>)}</div>
 <p>Adjust minutes for your pace, skips and gathering. Costs can include repairs and consumables.</p>
 <div className="buttons"><button type="button" onClick={()=>apply(defaults(r))}>Reset run</button><button className="primary">Apply changes</button></div>
 </form>
}
function Method({r}:{r:Run}){
 return <><p>Gold per run estimates your share of a clear. Only the run log reports a measured average. The log stays in this browser, separate from the estimates.</p>
 <h3>Boss gear and coin</h3>
 <p><a href={'https://maxdps.com/forever/dungeons/'+r.slug} target="_blank" rel="noreferrer">MaxDPS · {r.name}</a> provides map art, boss locations and published drop rates. Gear uses <a href="https://www.wowhead.com/forever" target="_blank" rel="noreferrer">Wowhead Forever</a> vendor prices. We multiply each by its drop chance, scaling totals above 100% to one item per encounter. Missing tables contribute zero. This can undercount multiple drops.</p>
 <p>Non-boss enemies, copper, materials, gathering yields and minutes are editable assumptions. {r.sample?<><a href={'https://www.foreverwiki.net/w/'+r.sample.replaceAll(' ','_')+'/'} target="_blank" rel="noreferrer">{r.sample}</a> is a reference for this wing’s enemies.</>:'This run uses estimated yields based on level and enemy mix.'} Boss coin, random gear outside the tables, quests, rare sales and chests are excluded.</p>
 <h3>Sharing and sales</h3>
 <p>We divide coin, group loot and boss gear equally over many clears. Gathering goes to you unless shared. Expected sales uses the lower of buyout and average sale price (or median listing), a 5% fee, regional sale rates and up to 10% of daily volume per run. Without demand data we assume 50% sell and no cap. All listed assumes full sales at buyout after fees. Unsold items and better vendor offers use vendor value.</p>
 <p>Hourly results use your run time and a <a href="https://worldofwarcraft.blizzard.com/en-us/news/24315281/wow-forever-hotfixes-december-18-2026" target="_blank" rel="noreferrer">five-instance hourly limit</a>. Only entered costs are deducted. World pins indicate approximate areas. Some bosses have no mapped position.</p>
 <p><a href="https://www.foreverwiki.net/dungeons/" target="_blank" rel="noreferrer">Dungeon directory</a> · <a href="https://github.com/Questie/QuestieDB/tree/master/data/Forever" target="_blank" rel="noreferrer">Questie gathering data</a></p></>
}
function RunLog({log,save,name}:{log:number[],save:(a:number[])=>void,name:string}){
 return <><p>{name} · {log.length?money(mean(log))+' average across '+log.length+' runs':'No runs recorded'}</p>
 <form onSubmit={e=>{e.preventDefault();const input=e.currentTarget.elements.namedItem('amount') as HTMLInputElement;save([input.valueAsNumber,...log]);input.value=''}}>
 <div className="fieldgrid"><label>Your net gold<input name="amount" required type="number" step=".0001" min="-100000" max="1000000" placeholder="0.00"/></label><button className="primary" style={{alignSelf:'end'}}>Add run</button></div>
 </form><p>Include coin, vendor income and actual auction proceeds after fees and costs. Saved on this device for this wing and auction house.</p>
 {log.map((x,i)=><div className="drow" key={i}>Run {log.length-i}<b>{money(x)}</b><button onClick={()=>save(log.filter((_,j)=>i!==j))}>Remove</button></div>)}</>
}
type Props={route:string,modal:string,open:(m:string)=>void,market:Market,listing:boolean,setListing:(b:boolean)=>void}
export function DungeonExplorer({route,modal,open,market,listing,setListing}:Props){
 const [plans,setPlans]=useState(()=>read<Record<string,Plan>>('d-plans',{}))
 const [logs,setLogs]=useState(()=>read<Record<string,number[]>>('d-log',{}))
 const [saved,save]=useState(()=>read<string[]>('d-saved',[]))
 const [last,remember]=useState(()=>read('d-last','the-shapers-terrace'))
 const [query,search]=useState(''),[area,filter]=useState('All regions'),[sort,order]=useState('Gold per run')
 const [cluster,group]=useState<Boss[]>([])
 const [boss,look]=useState<Boss>()
 const [tab,setTab]=useState('Income')
 const all=runs.map(r=>estimate(r,plans[r.key]||defaults(r),market,listing))
 const results=all.filter(({r})=>(area==='All regions'||(area==='Forever additions'?r.fresh:r.continent===area))&&keywords[r.key].includes(normalize(query)))
 const sorted=(items:Estimate[])=>[...items].sort((a,b)=>sort==='Gold per hour'?b.hourly-a.hourly:sort==='Level'?parseInt(a.r.level)-parseInt(b.r.level):sort==='Name'?label(a.r).localeCompare(label(b.r)):b.net-a.net)
 const floor=all.find(s=>s.r.key===route)
 const sim=floor||results.find(s=>s.r.key===last)||sorted(results)[0]||all.find(s=>s.r.key===last)||all[0]
 const {r,p,items,encounters}=sim
 const wings=all.filter(s=>s.r.slug===r.slug)
 const pins=results.filter((s,i)=>s.r.slug===r.slug?s===sim:i===results.findIndex(t=>t.r.slug===s.r.slug))
 const logKey=market.key+'/'+r.key,log=logs[logKey]||[]
 const close=()=>open('')
 function select(key:string){
  close();remember(key);write('d-last',key);search('');filter('All regions')
  location.hash='dungeons/'+key
  document.getElementById('dmap')?.scrollIntoView({block:'start'})
 }
 function apply(change:Partial<Plan>){
  const next={...plans,[r.key]:{...p,...change}}
  write('d-plans',next);setPlans(next)
 }
 function toggle(id:number){apply({skipped:p.skipped.includes(id)?p.skipped.filter(n=>n!==id):[...p.skipped,id]})}
 function inspect(b:Boss){look(b);open('Dungeon loot')}
 const marked=saved.includes(r.key)
 function mark(){
  const next=marked?saved.filter(k=>k!==r.key):[...saved,r.key]
  save(next);write('d-saved',next)
 }
 const sorter=<label className="picker"><SlidersHorizontal/><select aria-label="Rank dungeons" value={sort} onChange={e=>order(e.target.value)}>{['Gold per run','Gold per hour','Level','Name'].map(s=><option key={s}>{s}</option>)}</select><ChevronDown/></label>
 function directory(list:Estimate[]){
  return <div className="dlist">{sorted(list).map(s=>{
   const a=s.r,l=logs[market.key+'/'+a.key]
   return <button className={'drun '+(r.key===a.key?'current':'')} key={a.key} onClick={()=>select(a.key)}>
   <span className="dthumb" style={art(a)}/><span><strong>{label(a)}</strong>{a.fresh&&<em>Forever</em>}<small>Lvl {a.level} · {s.p.players} player{s.p.players===1?'':'s'} · {s.p.minutes} min{l?.length?' · Logged '+money(mean(l)):''}</small></span>
   <span className="dright"><b>{money(s.net)}/run</b><small>{money(s.hourly)}/hr</small></span><ChevronRight size={16}/></button>
  })}{!list.length&&<p>No matching runs.</p>}</div>
 }
 const missing=encounters.filter(e=>e.active&&!e.b.loot.length).length
 const enabled=skills(r)
 const detail=<><div className="dbosshead"><Swords size={18}/> Bosses <span>{encounters.filter(e=>e.active).length} included</span></div>
 {encounters.map(({b,gold,active})=><div className="drow" key={b.id}>
 <input aria-label={'Include '+b.name} type="checkbox" checked={active} onChange={()=>toggle(b.id)}/>
 <button className="dboss" onClick={()=>inspect(b)}><i className={active?'':'skipped'}>{b.id}</i><span>{b.name}{b.optional?' · Optional':''}{!b.pin?' · Unmapped':''}</span><b>{!b.loot.length?'No data':active?money(gold):'Skipped'}</b><ChevronRight size={15}/></button></div>)}</>
 return <div className="layout dun"><section className="left">
 <div className="panel map-panel" id="dmap">
 {floor?<><div className="dbar"><button onClick={()=>location.hash='dungeons'}><ArrowLeft size={16}/> World map</button>
 <label className="picker"><Castle/><select aria-label="Dungeon run" value={r.key} onChange={e=>select(e.target.value)}>{all.map(({r})=><option key={r.key} value={r.key}>{label(r)}</option>)}</select><ChevronDown/></label></div>
 {wings.length>1&&<div className="dwings">{wings.map(({r:a,net})=><button key={a.key} className={a===r?'on':''} onClick={()=>select(a.key)}>{a.wing} <b>{money(net)}</b></button>)}</div>}
 <Floor key={r.key} sim={sim} inspect={inspect} group={bs=>{group(bs);open("Dungeon bosses")}}/></>:<>
 <div className="toolbar"><label className="search"><Search/><input type="search" value={query} aria-label="Search dungeons, bosses or items" placeholder="Search dungeons, bosses or items" onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results.length)select(sim.r.key)}}/></label>
 <label className="picker"><MapPin/><select aria-label="Filter dungeons" value={area} onChange={e=>filter(e.target.value)}>{['All regions','Kalimdor','Eastern Kingdoms','Forever additions'].map(a=><option key={a}>{a}</option>)}</select><ChevronDown/></label></div>
 <WorldMap key={area+query} focus={[r.x,r.y]} empty={pins.length?'':'No matching dungeons'} render={(moved,collapse)=>pins.map(({r:a,net})=>
 <button key={a.slug} data-place={a.short} className={'marker dmark '+(a===r?'on':'')} style={position([a.x,a.y])} aria-label={label(a)+' '+money(net)+' per run'} title={label(a)+' · '+money(net)+'/run'} onClick={e=>{if(!moved.current||!e.detail){collapse();select(a.key)}}}>
 <span>{a.short}</span><b>{net.toFixed(2)}g</b></button>)}/>
 <div className="dlegend"><span><Castle size={16}/> {pins.length} dungeons · {results.length} runs</span><span>Estimated share per run · Select a pin</span></div></>}
 </div>
 <div className="dcatalog"><div className="ranking-head"><h2><Castle/>{floor?'All runs':'Dungeon runs'}</h2>{sorter}</div>
 <div className="panel">{directory(floor?all:results)}</div></div>
 </section>
 {!floor&&!results.length?<aside className="panel clear-panel"><h2>No matching runs</h2><button onClick={()=>{search('');filter('All regions')}}>Clear filters</button></aside>:<aside className="panel">
 <div className="banner art" style={art(r)}><div><small>LEVEL {r.level} {r.fresh?' · FOREVER':''}</small><h1>{label(r)}</h1><span><MapPin size={14}/> {r.location}</span></div><button aria-label={marked?'Unsave dungeon':'Save dungeon'} onClick={mark}><Bookmark fill={marked?'currentColor':'none'} size={21}/></button></div>
 <div className="detail-body"><div className="estimate" aria-live="polite"><div><span>Your estimated share</span><div className="value"><i className="coin"/>{money(sim.net)}<small>/run</small></div></div>
 <div className="dright"><b>{money(sim.hourly)}/hr</b><small>Group {money(sim.group)}</small></div></div>
 <div className="dconfig"><span><Users size={16}/> {p.players===1?'Solo':p.players+' players'}</span><span><Clock3 size={16}/> {p.minutes} min</span><button onClick={()=>open('Dungeon settings')}><SlidersHorizontal size={15}/> Adjust</button></div>
 {!floor&&<button className="primary" onClick={()=>select(r.key)}><Castle size={18}/>Explore dungeon<ChevronRight size={18}/></button>}
 <div className="tabs">{['Income','Bosses','Items'].map(t=><button key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==='Income'?<>
 <div className="dbreak">{[['Coin · '+p.mobs+' kills',sim.cash],['Boss gear · vendor',sim.gear],['Common drops',sim.loot],['Gathering',sim.gathered],['Your costs',-p.cost]].map(([t,n])=><div key={t}><span>{t}</span><b>{money(Number(n))}</b></div>)}</div>
 {enabled.length>0&&<><div className="dsub">Professions · choose up to two</div><div className="dwings">{enabled.map(skill=>{
 const active=p.professions.includes(skill)
 const amount=items.filter(t=>t.skill===skill).reduce((s,t)=>s+t.gold,0)
 return <button key={skill} disabled={!active&&p.professions.length>=2} className={active?'on':''} aria-pressed={active} onClick={()=>apply({professions:active?p.professions.filter(s=>s!==skill):[...p.professions,skill]})}>{active&&<Check size={14}/>}{skill} <b>+{money(amount)}</b></button>
 })}</div>{p.professions.length>0&&<label className="dshare"><input type="checkbox" checked={p.share} onChange={e=>apply({share:e.target.checked})}/> Split gathered items with the group</label>}</>}
 </>:tab==='Bosses'?detail:<>
 <p>Quantity for the group · value per item after sales · your share</p>
 {items.map(t=><div key={t.id} className="drow"><img width="32" height="32" src={'./icons/'+t.id+'.jpg'} alt=""/><span><Item id={t.id}>{itemName[t.id]}</Item><small>{t.qty.toFixed(2)} × {money(t.each/10000)} · {t.soldFraction?Math.round(t.soldFraction*100)+'% AH':'Vendor'}</small></span><b>{t.active?money(t.gold):t.skill+' off'}</b></div>)}
 <p>Select a boss under Bosses for gear and drop rates.</p></>}
 {missing>0&&<p className="dnote">{missing} included {missing===1?'boss has':'bosses have'} no loot data. Their gear adds 0g.</p>}
 <div className="dsales"><button className={!listing?'on':''} onClick={()=>setListing(false)}>Expected sales</button><button className={listing?'on':''} onClick={()=>setListing(true)}>All listed</button></div>
 <div className="dlog"><div>Recorded average<small>{log.length?money(mean(log))+' · '+log.length+' runs':'No runs logged'}</small></div><button onClick={()=>open('Dungeon run log')}><Plus size={15}/> Log run</button></div>
 <button className="dmethod" onClick={()=>open('Dungeon estimates')}>How this estimate works</button>
 </div></aside>}
 {modal.startsWith('Dungeon')&&<Modal label={modal==='Dungeon loot'&&boss?boss.name:modal} close={close}>
 {modal==='Dungeon comparison'||modal==='Dungeon favorites'?<><div className="list-head">Your share {sorter}</div>{directory(modal==='Dungeon favorites'?all.filter(a=>saved.includes(a.r.key)):all)}</>:modal==='Dungeon estimates'?<Method r={r}/>:modal==='Dungeon settings'?<Settings sim={sim} apply={p=>{apply(p);close()}}/>:modal==='Dungeon run log'?<RunLog name={label(r)} log={log} save={a=>{const next={...logs,[logKey]:a};setLogs(next);write('d-log',next)}}/>:modal==="Dungeon bosses"?<><p>Bosses near this point</p>{cluster.map(b=><button className="drun" key={b.id} onClick={()=>inspect(b)}>{b.id} · {b.name}<ChevronRight size={15}/></button>)}</>:boss&&<>
 <p>Published chance · vendor price · your expected share if included</p>
 {drops(boss).map(t=><div key={t.id} className="drow"><span><Item id={t.id}>{t.name}</Item><small>{t.pct}% · {money(t.copper/10000)} vendor</small></span><b>{money(t.gold/p.players)}</b></div>)}
 <p>{boss.loot.length?'Combined chances over 100% are scaled to one gear drop.':'No priced gear data for this encounter.'} Skipping a boss removes its gear. Adjust kills and clear time separately.</p>
 <button className="primary" onClick={()=>{toggle(boss.id);close()}}>{p.skipped.includes(boss.id)?'Include boss':'Skip boss'}</button></>}
 </Modal>}
 </div>
}
