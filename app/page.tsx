"use client"
import {useState,useEffect,useRef,type ReactNode} from 'react'
import {Map as MapIcon,Globe2,Bookmark,ChartNoAxesColumn,ChevronDown,Search,X,Compass,CircleHelp,RefreshCw,Trophy,MapPinned,Pickaxe,Crown,Check,ArrowUpDown,BookOpen,SlidersHorizontal} from 'lucide-react'
import {routes,defaults,restoreSettings,simulate,type Profession,type Config} from '../lib/model'
import {regions,sets,factions,initialKey,pvpDefault,traded,loadMarket,type Market,markets} from '../lib/market'
declare const API_ORIGIN:string
import snapshot from '../lib/snapshot.json'
import {mapFor} from '../lib/path'
import {ZoneMap} from './zone'
import {Atlas,art,areas,continent,NumberGold} from './atlas'
import {Adjust,Detail,SkillPicker} from './detail'

const normalize=(text:string)=>text.toLowerCase().replace(/[’']/g,'').trim()
const index=Object.fromEntries(routes.map(r=>{
 const geo=mapFor(r.id,r.key)
 return [r.key,normalize([r.zone,r.mob,r.spot,r.key==='hyjal-249490'?'chimera chimaera chimeras':r.key==='hyjal-cradle'?'turtle stag tortolla':'',...[...r.drops,...(r.secondTarget?.drops||[]),...r.skinning,...r.mining,...r.herbalism].map(a=>a[1]),...new Set([...geo.herbs,...geo.ore,...geo.mobs].map(a=>a[2]))].join(' '))]
}))
const snap:Market={source:'Snapshot',...snapshot}
const title=(key:string)=>key.replace(/^([A-Z]+)-(.+)-(Alliance|Horde)$/,'$1 · $2 · $3')
function stamp(m:Market){return new Date(m.ts*1000).toISOString().slice(0,16).replace('T',' ')+' UTC'}
function read<T,>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem('goldtrail:'+location.pathname+':'+(key.startsWith('p:')||key.startsWith('t:')?'gt6:':'gt3:')+key)||'null')??fallback}catch{return fallback}}
function write(key:string,data:unknown){try{localStorage.setItem('goldtrail:'+location.pathname+':'+(key.startsWith('p:')||key.startsWith('t:')?'gt6:':'gt3:')+key,JSON.stringify(data))}catch{}}
function Modal({label,close,children}:{label:string,close:()=>void,children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} aria-label={label} onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}><section><div className="modal-head"><h2>{label}</h2><button aria-label="Close" onClick={close}><X/></button></div>{children}</section></dialog>
}
function Credit(){return <a className="credit" href="https://umbralmarket.com/forever" target="_blank" rel="noreferrer">Data by Umbral Market</a>}
function MarketPicker({market,update,busy}:{market:Market,update:(key:string)=>void,busy:boolean}){
 const house=markets.find(h=>h.key===market.key)!
 const [selected,set]=useState([house.region.toUpperCase(),sets['BADE'.indexOf(house.set)],market.key.split('-').at(-1)!])
 return <><p>Choose the auction house used to price every route.</p>
 {[regions,sets,factions].map((items,i)=><div className="choices" key={i}><b>{['Region','Ruleset','Faction'][i]}</b><div>{items.map(item=><button className={item===selected[i]?'chosen':''} key={item} onClick={()=>set(selected.map((a,n)=>n===i?item:a))}>{item}</button>)}</div></div>)}
 <p>{market.source} · {stamp(market)}<br/>{Object.keys(market.values).length}/{traded.length} auction items priced</p>
 <p className="source-note">{market.connection==='direct'?'Connected to Blizzard directly.':market.connection==='failed'?'Blizzard request failed. Showing the public feed.':market.source==='Snapshot'?'Offline snapshot. Refresh for recent prices.':market.connection==='unconfigured'?'Direct Blizzard access is not configured. Using the public Blizzard-derived feed.':'Public Blizzard-derived feed.'} <Credit/></p>
 <button className="primary" disabled={busy} onClick={()=>update(selected.join('-'))}>{busy?'Checking auctions…':'Use auction house'}</button></>
}
export default function Home(){
 const [inside,enter]=useState(false)
 const [market,setMarket]=useState<Market>(snap)
 const [busy,loading]=useState(false),[warning,warn]=useState('')
 const [id,select]=useState('ungoro'),[saved,save]=useState<string[]>([])
 const [configs,configure]=useState<Record<string,Config>>({})
 const [modal,open]=useState(''),[query,search]=useState(''),[area,setArea]=useState('All continents'),[prof,setProf]=useState('All professions')
 const [listing,setListing]=useState(false)
 const [sort,setSort]=useState('Gold per hour')
 const input=useRef<HTMLInputElement>(null)
 const pending=useRef(0)
 async function update(key:string){
  const call=++pending.current
  loading(true);warn('')
  const cacheKey=API_ORIGIN+':'+key+':'+traded.length
  const cached=read<Market|null>('p:'+cacheKey,null)
  try{
   let m=cached
   if(!m||m.connection==='unconfigured'||Date.now()-read('t:'+cacheKey,0)>=3600000||Date.now()-m.ts*1000>86400000){
    m=await loadMarket(API_ORIGIN,key,AbortSignal.timeout(27000))
    write('p:'+cacheKey,m);write('t:'+cacheKey,Date.now())
   }
   if(call!==pending.current)return
   setMarket(m);write('house-v2',key)
  }catch{
   if(call!==pending.current)return
   if(cached||key===initialKey){
    setMarket(cached||snap);write('house-v2',key)
    warn('Auction refresh unavailable. Showing stored prices for '+title(key)+'.')
   }else warn('No prices available for '+title(key)+'. Your previous market is still selected.')
  }finally{if(call===pending.current)loading(false)}
 }
 useEffect(()=>{
  save(read('saved',[]))
  const previous=read<Record<string,Config>>('config',{})
  const migrated:Record<string,Config>={}
  for(const r of routes){
   const old=previous[r.key]
   if(!old)continue
   // Legacy kill times included movement. Preserve relative speed edits.
   const start=defaults(r)
   migrated[r.key]={...start,...old,seconds:Math.max(1,Math.min(3600,Math.round(start.seconds*old.seconds/(r.id==='hyjal'?124:r.seconds)*10)/10))}
  }
  const stored=read('lap-config',migrated)
  for(const r of routes)if(stored[r.key])stored[r.key]=restoreSettings(r,stored[r.key])
  configure(stored)
  const load=()=>update(read('house-v2',pvpDefault(read('house',initialKey))))
  load()
  const timer=setInterval(load,3600000)
  const key=(e:KeyboardEvent)=>{if(e.key==='/'&&input.current&&!document.querySelector('dialog')&&document.activeElement!==input.current){e.preventDefault();input.current?.focus()}}
  window.addEventListener('keydown',key)
  return ()=>{clearInterval(timer);window.removeEventListener('keydown',key)}
 },[])
 const ranked=routes.map(r=>{
  const base=configs[r.key]||defaults(r)
  return simulate(r,{...base,listing,profession:prof==='All professions'?base.profession:prof as Profession},market.values,market.sales)
 }).sort((a,b)=>b.total-a.total)

 const filtered=ranked.filter(x=>(area==='All continents'||continent(x.r.id)===area)&&(prof==='All professions'||prof===x.profession)&&index[x.r.key].includes(normalize(query)))

 const current=filtered.find(x=>x.r.key===id)||filtered[0]||ranked.find(x=>x.r.key===id)!
 // Each atlas pin represents the best match in its zone, except when previewing a specific route.
 const zones=filtered.filter((x,i)=>x.r.id===current.r.id?x===current:filtered.findIndex(y=>y.r.id===x.r.id)===i)
 const variants=routes.filter(r=>r.id===current.r.id).map(r=>ranked.find(x=>x.r.key===r.key)!)
 if(current.r.id==='hyjal')variants.push(...variants.splice(0,1))
 function changeRoute(key:string){
  const next=ranked.find(x=>x.r.key===key)!
  if(!index[key].includes(normalize(query)))search('')
  if(prof!=='All professions'&&next.profession!==prof)setProf('All professions')
  select(key)
 }
 const list=filtered.filter(x=>modal!=='Saved routes'||saved.includes(x.r.key)).sort((a,b)=>sort==='Zone'?a.r.zone.localeCompare(b.r.zone):sort==='Level'?parseInt(a.r.level)-parseInt(b.r.level):b.total-a.total)
 const reset=()=>{enter(false);search('');setArea('All continents');setProf('All professions')}
 function choose(next:string){
  select(next);enter(true);open('')
  setTimeout(()=>{const el=document.getElementById('explorer');if(el&&(el.getBoundingClientRect().top<0||window.innerWidth<950))el.scrollIntoView({block:'start',behavior:'smooth'})},35)
 }
 function apply(v:Config){const all={...configs,[current.r.key]:v};select(current.r.key);configure(all);write('lap-config',all);if(v.profession!==prof)setProf('All professions');open('')}
 function mark(key:string){const all=saved.includes(key)?saved.filter(x=>x!==key):[...saved,key];save(all);write('saved',all)}
 function picker(icon:ReactNode,value:string,options:string[],set:(s:string)=>void){
  return <label className="picker">{icon}<select value={value} aria-label={options[0]} onChange={e=>set(e.target.value)}>{options.map(x=><option key={x}>{x}</option>)}</select><ChevronDown/></label>
 }
 return <>
 <header><div className="wrap top">
 <button className="brand" onClick={()=>{reset();select('ungoro')}}><img src="./favicon.svg" height={46} width={46} alt=""/><span>Goldtrail<small>WoW Forever</small></span></button>
 <nav><button className="active" onClick={reset}><MapIcon/>Map explorer</button><button onClick={()=>open('Compare routes')}><ChartNoAxesColumn/>Compare</button><button onClick={()=>open('Saved routes')}><Bookmark/>Saved{saved.length>0&&<small>{saved.length}</small>}</button></nav>
 <div className="tools"><button className="market" onClick={()=>open('Auction house')}><Globe2/>{title(market.key)}<ChevronDown/></button><button title="About the data" aria-label="About the data" className="help" onClick={()=>open('About the data')}><CircleHelp/></button></div>
 </div></header>
 <main className="wrap">
 {warning&&<div className="warning">{warning}<button onClick={()=>warn('')} aria-label="Dismiss"><X/></button></div>}
 {market.source!=='Snapshot'&&Object.keys(market.values).length<traded.length&&<div className="warning">Prices available for {Object.keys(market.values).length} of {traded.length} items. Missing quotes use vendor value.</div>}
 {market.connection==='failed'&&<div className="warning">Blizzard was unavailable. Using Umbral Market prices.</div>}
 <div className="layout"><section className="left">
 <div id="explorer" className="map-panel panel">
 {inside?<ZoneMap sim={current} key={current.r.id} options={zones} variants={variants} changeRoute={changeRoute} exit={()=>enter(false)} choose={n=>choose(n)}/>:<>
 <div className="toolbar"><label className="search"><Search/><input ref={input} type="search" aria-label="Search zones, mobs or items" placeholder="Search zones, mobs, or items" value={query} onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&filtered.length)choose(filtered[0].r.key)}}/>{query?<button aria-label="Clear search" onClick={()=>search('')}><X/></button>:<kbd>/</kbd>}</label>
 {picker(<MapPinned/>,area,['All continents',...areas],setArea)}<button className="picker skill-filter" onClick={()=>open('Professions')}><Pickaxe/>{prof.includes(' + ')?'2 professions':prof}<ChevronDown/></button>
 </div>
 <Atlas key={area+prof+query} list={zones} current={current.r.id} choose={zone=>choose(zones.find(x=>x.r.id===zone)!.r.key)} area={area}/></>}
 </div>
 <div className="ranking-head"><h2><Trophy/>Top routes</h2><button onClick={()=>open('Compare routes')}>Compare routes</button></div>
 <div className="cards">{filtered.slice(0,3).map((x,n)=><button className="card art" style={art(x.r.id)} key={x.r.key} onClick={()=>choose(x.r.key)}>
 <span className="badge">#{n+1}</span><strong>{x.r.zone}</strong><span className="card-target">{x.r.mob}</span><span className="card-line"><NumberGold amount={x.total}/><span>{x.profession==='None'?'No gathering':x.profession}</span></span></button>)}
 {!filtered.length&&<button className="textlink" onClick={reset}>Clear search and filters</button>}</div>
 </section>
 {filtered.length>0?<Detail seeRoutes={()=>choose(current.r.key)} setListing={setListing} key={current.r.key} sim={current} marked={saved.includes(current.r.key)} save={()=>mark(current.r.key)} open={open} change={apply}/>:<aside className="panel clear-panel"><Search size={24}/><h2>No matching route</h2><p>Try a different zone, creature or resource.</p><button className="textlink" onClick={reset}>Reset filters</button></aside>}
 </div>
 <footer><button onClick={()=>open('Auction house')}><RefreshCw size={14} className={busy?'spin':''}/>{busy?'Checking auctions…':(market.source==='Snapshot'?'Stored prices':market.source)+' · '+stamp(market)}</button><Credit/><button onClick={()=>open('About the data')}><BookOpen size={15}/>Sources &amp; method</button></footer>
 </main>
 {modal&&<Modal label={modal} close={()=>open('')}>
 {modal==='Professions'?<div className="alternatives"><p>Choose up to two professions. Rankings include routes that support every selected profession.</p>
 <SkillPicker value={prof} select={v=>setProf(v==='None'?'All professions':v)}/>
 {['All professions','None'].map(p=><button key={p} className={prof===p?'chosen':''} onClick={()=>setProf(p)}>{p==='None'?'No gathering':p}{prof===p?' ✓':''}</button>)}
 <button className="textlink" onClick={()=>open('')}>Show {filtered.length} routes</button></div>:modal==='Adjust simulation'?<Adjust sim={current} apply={apply}/>:modal==='Auction house'?<MarketPicker market={market} busy={busy} update={key=>{open('');update(key)}}/>:modal==='About the data'?<div className="about">
 <h3>Where prices come from</h3><p>{title(market.key)} · {market.source} · {stamp(market)}. <Credit/>. The pricing API uses the <a target="_blank" rel="noreferrer" href="https://us.forums.blizzard.com/en/blizzard/t/wow-forever-api-what-works-so-far-plus-a-ts-client/60334">Blizzard Forever commodities API</a> when configured. Otherwise it uses Umbral Market’s hourly Blizzard feed, with a dated US PvP Alliance snapshot for offline use.</p>
 <p>Current quotes cover {Object.keys(market.values).length} of {traded.length} items. {market.salesTs?'Regional sales data from '+new Date(market.salesTs*1000).toISOString().slice(0,10)+'.':'Regional sales data may be unavailable.'}</p>
 <h3>How gold is calculated</h3><p>We measure the closed loop using <a href="https://wago.tools/db2/UiMapAssignment/csv?build=1.60.1.71346" target="_blank" rel="noreferrer">Forever map dimensions</a>. Each lap includes travel, fights, looting and profession time. Respawns limit stops per lap. Competition reduces your share. The model estimates sustained hourly rates. It does not predict the first lap. Loot value uses drop chance × average stack × kills. Expected sales uses the lower of the current buyout and regional average sale price. Without an average it uses the listing median as a ceiling when available. We apply the regional sale rate and limit sales for your whole session to your share of one day’s estimated auction house volume. With no demand data we assume a 50% sale rate and no daily cap. Remaining items go to a vendor. Unlisted items use vendor value only.</p>
 <p>All listed assumes every unit sells at the lowest current listing, after your fee. Both modes use the vendor when it pays more. Sales data comes from regional TSM figures via Umbral Market. It includes coin drops where recorded and excludes repairs, deposits and rare gear. Choose one gathering profession per route. Nearby nodes within 3.2% of map width count toward estimates. Sites less than 30 yards from the same stop share its yield. The model adds return trips from the path to each active stop. Node availability, yield and timers are adjustable assumptions.</p>
 <h3>Reading the map</h3><p>Select a zone, then choose a route to change the loop, spawn pins, loot and profession estimates. Each route has its own saved settings. Search includes mapped resources even when a reliable income estimate is unavailable. The numbered loop connects documented camps. These waypoints are suggested paths between spawn locations. Adjust for cliffs, water and roaming enemies. Select a pin to see its coordinates. A number beside a pin means nearby sites are grouped. Choose Whole zone to include distant sites for the target and modeled resources. The locations come from Forever Wiki’s QuestieDB data. Shared spots may hold different resources. Open Route guide for sources. Default kill times and spawn counts are estimates. Additional circuits assume a five-minute respawn, or ten minutes for elite giants. The level 60 solo presets assume 5 to 16 seconds for combat and looting ordinary enemies, and 35 to 50 seconds for elites. Enter a timed run for Skinning, Skinning + Mining or no gathering. For Skinning + Mining enter kills and whole veins from the same run. Mining uses <a href="https://farmboy.evyl.net/farms/ore" target="_blank" rel="noreferrer">Farmboy’s observed loot per gather</a> and an adjustable estimate of three taps per vein. The other profession estimates still use the loop. Forever loot samples come from Wowhead and <a target="_blank" href="https://farmboy.evyl.net/skinning" rel="noreferrer">Farmboy</a>. Rates are reference samples and do not refresh with auction prices. Small samples also come from <a href="https://foreverdroprate.com/mobs/244525" target="_blank" rel="noreferrer">Forever Drop Rate</a> and <a href="https://guide.wow4ever.se/en/npc/248041" target="_blank" rel="noreferrer">Forever Guide</a>. Where Forever data is missing, estimated rates, stack sizes and spawn counts use sources including <a target="_blank" href="https://www.foreverwiki.net/gold/" rel="noreferrer">Forever Wiki</a> and <a target="_blank" href="https://forevergoblin.trade/farming" rel="noreferrer">Forever Goblin</a>. Actual Forever spawns may differ. Choose up to two professions to compare their combined earnings across eligible zones. All professions uses your route settings, initially the best return.</p><p>Classic maps and item icons from Wowhead. Mount Hyjal map from Forever Wiki and zone image from <a href="https://foreverbriefing.com/zones/mount-hyjal" target="_blank" rel="noreferrer">Forever Briefing</a>. Goldtrail is an independent fan tool. Saved routes and adjustments stay in this browser.</p></div>:
 <>{(area!=='All continents'||query||prof!=='All professions')&&<div className="filter-summary"><span>{[area,query,prof].filter(x=>x&&x!=='All professions'&&x!=='All continents').join(' · ')}</span><button className="textlink" onClick={reset}>Clear filters</button></div>}<div className="list-head"><span>{list.length} {list.length===1?'route':'routes'} · {listing?"All listed":"Expected sales"}{prof!=='All professions'?' · '+prof:''}</span>{picker(<ArrowUpDown/>,sort,['Gold per hour','Zone','Level'],setSort)}</div>
 {list.length===0&&<div className="no-saved"><Bookmark/><h3>{modal!=='Saved routes'||saved.length?'No matches':'No saved routes yet'}</h3>{modal!=='Saved routes'||saved.length?<button onClick={reset}>Clear filters</button>:<p>Use the bookmark on a route to keep it here.</p>}</div>}
 {list.map(x=><div className="comparison" key={x.r.key}><button onClick={()=>choose(x.r.key)}><span className="thumb art" style={art(x.r.id)}/><span>{x.r.zone}<small>{x.r.mob} · Lv. {x.r.level} · {x.profession==='None'?'No gathering':x.profession}</small></span><NumberGold amount={x.total} digits={2}/></button>
 <button className={saved.includes(x.r.key)?'active':''} aria-label={(saved.includes(x.r.key)?'Unsave ':'Save ')+x.r.zone+' '+x.r.mob} onClick={()=>mark(x.r.key)}><Bookmark fill={saved.includes(x.r.key)?'currentColor':'none'}/></button></div>)}
 <p><Credit/></p></>}
 </Modal>}
 </>
}
