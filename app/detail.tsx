import {useState} from 'react'
import {Bookmark,Info,MapPin,SlidersHorizontal,Swords,Timer,ChevronRight,ChevronDown,ExternalLink,Check,Coins,Skull} from 'lucide-react'
import type {Config,Result,Profession} from '../lib/model'
import {skills,toggleSkill,professions,defaults,targets,routes,weightedLoot} from '../lib/model'
import {art,continent,NumberGold} from './atlas'
export function professionIcon(p:Profession){
 if(p.includes(' + '))return <span className="pair-icons">{skills(p).map(x=><img key={x} width="22" height="22" alt="" src={'./icons/'+x.toLowerCase()+'.jpg'}/>)}</span>
 return <img className="item" width="30" height="30" alt="" src={'./icons/'+p.toLowerCase()+'.jpg'}/>
}
export function SkillPicker({value,select,available=professions}:{value:string,select:(v:Profession)=>void,available?:readonly Profession[]}){
 const active=skills(value)
 return <div className="skill-checks" role="group" aria-label="Gathering professions">
 {professions.filter(p=>p!=='None'&&available.includes(p)).map(p=><label key={p}>
 <input type="checkbox" checked={active.includes(p)} disabled={active.length>=2&&!active.includes(p)} onChange={()=>select(toggleSkill(value,p))}/>{p}</label>)}
 </div>
}
function money(copper:number){
 const amount=Math.round(copper)
 if(copper>0&&amount===0)return '<1c'
 return [amount>=10000?Math.floor(amount/10000)+'g':'',amount%10000>=100?Math.floor(amount/100)%100+'s':'',amount%100||!amount?amount%100+'c':''].filter(Boolean).join(' ')
}
export function Detail({sim,seeRoutes,setListing,marked,save,open,change}:{sim:Result,seeRoutes:()=>void,setListing:(v:boolean)=>void,marked:boolean,save:()=>void,open:(name:string)=>void,change:(c:Config)=>void}){
 const [tab,setTab]=useState("Loot table")
 const {r,c,items,cash,kills,total,profession,options,added}=sim
 const [expanded,setExpanded]=useState('')
 const goal=profession.includes('Skinning')&&(r.secondTarget||r.key==='hyjal-249490')?sim.paceForGoal(30):null
 const auction=items.reduce((sum,i)=>sum+i.sold*i.price*(1-c.fee/100)/10000,0)
 const mining=items.filter(i=>i.source==='Mining')
 const miningGold=mining.reduce((sum,i)=>sum+i.gold,0)
 const crystals=mining.filter(i=>i.id===248819||i.id===12363)
 const crystalGold=crystals.reduce((sum,i)=>sum+i.gold,0)
 const skinOnly=options.find(o=>o.name==='Skinning')
 const slots=['Loot table','Professions','Route guide']
 return <aside id="detail" className="panel">
 <div className="banner art" style={art(r.id)}>
 <button className={'save '+(marked?'active':'')} aria-label={marked?'Remove saved route':'Save route'} title={marked?'Remove saved route':'Save route'} onClick={save}><Bookmark fill={marked?'currentColor':'none'}/></button>
 <div><h1>{r.zone}</h1><div className="location"><MapPin/>{continent(r.id)}<span>•</span>Level {r.level}</div></div>
 </div>
 <div className="detail-body">
 <div className="estimate"><div>
 <button className="caption" onClick={()=>open('About the data')}>Estimated gold per hour <Info size={14}/></button>
 <div className="value" aria-live="polite"><span className="coin"/>{total.toFixed(2)}<small>g/hr</small></div></div>
 <button className="best" onClick={()=>setTab("Professions")}><span>{profession===options[0].name?'Best professions':'Professions'}</span><strong>{professionIcon(profession)}{profession==='None'?'No gathering':profession}<ChevronDown size={14}/></strong></button>
 </div>
 <div className="valuation" role="group" aria-label="Price model for all routes">
 <button aria-pressed={!c.listing} onClick={()=>setListing(false)}>Expected sales</button>
 <button aria-pressed={c.listing} onClick={()=>setListing(true)}>All listed</button>
 </div>
 {!c.listing&&<div className="market-gap">At listed prices <strong>{sim.listedTotal.toFixed(2)}g/hr</strong> · {c.demand}% daily volume cap</div>}
 {items.some(i=>i.unpriced)&&<p className="yield-note">Missing prices use vendor value.</p>}
 {!c.listing&&items.some(i=>i.ah&&!i.vendor&&i.history?.rate==null)&&<p className="yield-note">Some sale rates are unavailable. Assuming 50%.</p>}
 {items[0]&&items[0].gold>total*.65&&<p className="yield-note">{items[0].name} accounts for {(100*items[0].gold/total).toFixed(0)}% of earnings.</p>}
 <div className="metrics">
 <span className="target-list"><Skull/>{targets(r).join(' · ')}<button className="textlink" onClick={seeRoutes}>{routes.filter(x=>x.id===r.id).length} routes</button></span><span><Swords/>{kills.toFixed(1)} kills/hr</span><span><Timer/>{sim.timed?c.runMinutes+' min run':'~'+c.respawn+' min respawn'}</span>
 </div>
 {sim.timed?<p className="yield-note">Your pace · {c.runKills} kills in {c.runMinutes} min including travel{profession==='Skinning + Mining'?', skinning and mining':profession==='Skinning'?' and skinning':''}.</p>:<div className="pace"><span>{Math.round(sim.distance).toLocaleString('en-US')} yd / lap</span><span>{(sim.lap/60).toFixed(1)} min / lap</span><span>{sim.laps.toFixed(1)} laps/hr</span></div>}
 {goal&&<div className="benchmark"><strong>30g/hr</strong> takes about {goal} kills/hr at these prices{r.secondTarget?' with '+c.stagShare+'% stags':''}. <button className="textlink" onClick={()=>open('Adjust simulation')}>Set your pace</button></div>}
 <div className="pace proceeds"><span>Auctions {auction.toFixed(2)}g</span><span>Vendor {Math.max(0,total-auction-cash).toFixed(2)}g</span>{cash>0&&<span>Coin {cash.toFixed(2)}g</span>}<span>per hour</span></div>
 {mining.length>0&&<div className="vein-summary">
 <div><strong>Mining</strong><span>{sim.veins.toFixed(1)} veins/hr · {c.taps} taps/vein</span><strong>{miningGold.toFixed(2)}g/hr</strong></div>
 {profession==='Skinning + Mining'&&skinOnly&&<p>{(total-skinOnly.total)>=0?'+':''}{(total-skinOnly.total).toFixed(2)}g/hr vs. Skinning alone · {skinOnly.kills.toFixed(1)} → {kills.toFixed(1)} kills/hr{(sim.timed||skinOnly.timed)?' (one pace simulated)':''}</p>}
 {crystalGold>0&&<p>Without {crystals.map(i=>i.name).join(' or ')} drops, {(total-crystalGold).toFixed(2)}g/hr. Rare drops are averaged across runs.</p>}
 </div>}
 {sim.sites>0&&!sim.timed&&<p className="yield-note">{sim.sites} mapped stops · {sim.harvests.toFixed(1)} gathers/hr at {c.availability}% availability</p>}
 {r.secondTarget&&<p className="yield-note">Kill mix · {c.stagShare}% stags and {100-c.stagShare}% turtles. Rates below reflect this mix.</p>}
 <div className="tabs">{slots.map(t=><button key={t} aria-pressed={t===tab} className={t===tab?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div>
 {tab==="Loot table"?<div className="drops">
 <div className="loot headings"><span>Item &amp; rate</span><span>Profit each</span><span>Gold/hr</span></div>
 {items.map(i=>{
 const key=r.key+i.id+i.source,show=expanded===key
 return <div key={key} className="row">
 <button className="loot" aria-expanded={show} onClick={()=>setExpanded(show?'':key)}>
 <span><img className="item" width={32} height={32} src={'./icons/'+i.id+'.jpg'} alt=""/><span>{i.name}<small>{i.stack===undefined?(i.qty>0&&i.qty<0.1?i.qty.toPrecision(2):i.qty.toFixed(1))+'/hr':Number(i.rate.toFixed(2))+(i.source==='Skinning'&&r.skinSample?'/100':'%')} · {i.source}{i.origin==='Estimate'?' · Est.':i.origin==='Custom'?' · Yours':''}</small></span></span>
 <span className="net-unit">{money(i.each)}</span>
 <span className="gold">{i.gold>0&&i.gold<.01?'<0.01':i.gold.toFixed(2)}g</span>
 </button>
 {show&&<div className="explain"><b>{money(i.each)} net per item</b>{i.perDrop!==null&&<> · {money(i.perDrop)} per drop on average</>}<br/>
 {i.vendor?'Vendor value':c.listing?'After '+c.fee+'% auction fee':'Includes '+c.fee+'% auction fee and vendor sales of unsold items'}.<br/>
 {i.origin==='Forever'?'Forever sample':i.origin==='Estimate'?'Reference estimate':i.origin==='Custom'?'Your rate':'Map estimate'} · {i.qty.toFixed(2)} units/hr{ i.stack?i.source==='Skinning'&&r.skinSample?' · '+Number(i.rate.toFixed(2))+' per 100 skins':' · '+i.stack+' per drop':' · '+i.sites.toFixed(1)+' weighted stops · '+Number((i.units*c.gather/100).toFixed(4))+(i.source==='Mining'?' per eligible vein':' per gather')}<br/>{i.ah>0&&<>Lowest listing {(i.ah/10000).toFixed(4)}g{ i.history?.avg?' · Regional sale avg '+(i.history.avg/10000).toFixed(4)+'g':''}<br/></>}
 {i.vendor?'Vendor':'Auction'} price {(i.price/10000).toFixed(4)}g each {i.vendor?'':'before fees'}
 {!i.vendor&&<><br/>{i.sold.toFixed(2)} sold/hr · {(i.qty-i.sold).toFixed(2)} vendored/hr</>}
 {i.history?.daily!=null&&<><br/>{i.history.daily.toFixed(1)} sales/day per house · {i.history.rate!=null?(100*i.history.rate).toFixed(1)+'% regional sale rate':'No sale rate'}</>}
 {i.unpriced&&<><br/>No auction quote</>}
 {total>0&&<><br/>{(i.gold/total*100).toFixed(0)}% of route income</>} <a href={'https://umbralmarket.com/forever/item/'+i.id} target="_blank" rel="noreferrer">{i.name} <ExternalLink size={12}/></a></div>}</div>
 })}
 {cash>0&&<div className="loot"><span><Coins/><span>Coin drops<small>Per kill</small></span></span><span className="net-unit">{money(r.coin)}</span><span className="gold">{cash.toFixed(2)}g</span></div>}
 <p className="yield-note">Profit each includes fees and vendor sales. {r.skinSample&&profession.includes('Skinning')?'Skinning shows average units per 100 skins. ':''}Est. marks a reference estimate. Select a row for details. Repairs and listing deposits are excluded.</p>
 </div>:tab==="Professions"?<div className="alternatives">
 <p>Select up to two professions. Clear both for creature loot only. Travel, fighting and gathering share the same hour. Each total includes creature loot. {c.runProfession!=='Auto'&&<>Your recorded pace applies only to {c.runProfession==='None'?'no gathering':c.runProfession}. Other options use simulated laps.</>}</p>
 <SkillPicker value={profession} available={options.map(o=>o.name)} select={profession=>change({...c,profession})}/>
 {options.map(opt=><button key={opt.name} className={opt.name===profession?'chosen':''} onClick={()=>change({...c,profession:opt.name})}>
 {professionIcon(opt.name)}<span>{opt.name==='None'?'No gathering':opt.name}<small>{opt.timed?'Your pace · ':''}{opt.name==='None'?'Base loot':opt.added.toFixed(2)+'g from '+opt.name.toLowerCase()+' · '+opt.kills.toFixed(1)+' kills/hr'}</small></span>
 {opt.name===profession&&<Check size={16}/>}<NumberGold amount={opt.total} digits={2}/></button>)}
 <button className="textlink" onClick={()=>change({...c,profession:'Best'})}>Use most profitable setup</button>
 </div>:<div className="guide"><h3>{r.spot}</h3><p>{r.guide}</p>{sim.timed?<p>Your timed run sets the kill rate, including travel and all other stops.</p>:<p>{c.spawns} estimated spawns · {c.respawn} min respawn · {c.seconds}s per kill and loot, plus travel</p>}
 <p>Travel uses {c.speed} yd/s and {c.terrain}% of straight-line distance. Gathering assumes {c.availability}% of the mapped stops are active, {c.herbMinutes} min for herbs and {c.oreMinutes} min for ore to return. Change these estimates under Adjust simulation.</p>
 {r.mining.length>0&&<p>Mining averages come from <a href="https://farmboy.evyl.net/farms/ore" target="_blank" rel="noreferrer">Farmboy’s Forever samples</a>. We assume {c.taps} successful taps per vein and {c.harvest} seconds to gather a whole node. Adjust both for your character. Only mapped veins near the loop count. {r.id==='hyjal'?'Hyjal currently includes Heavy Thorium Veins (732 recorded gathers). Rich Thorium locations are not included.':''}</p>}
 <p>{r.foreverDrops.length} of {r.drops.length+(r.secondTarget?.drops.length||0)} regular loot rates use Wowhead Forever samples. {r.skinSample?<>Skin yields use Farmboy’s sample of {r.skinSample.toLocaleString('en-US')} records. </>:null}Your settings override reference values.</p><p>{r.notes}</p><p>Follow the numbered stops in order, then return to the first. Pins show possible locations. Active spawns vary. The route connects camps directly, so allow for detours around terrain.</p><div className="links">{r.sources.map(([label,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{label}<ExternalLink size={12}/></a>)}</div></div>}
 <div className="action">{c.hours!==1&&<p>{c.hours} hour session · <b>{(total*c.hours).toFixed(2)}g</b></p>}<button className="primary" onClick={()=>open('Adjust simulation')}><SlidersHorizontal size={18}/>Adjust simulation</button></div>
 </div>
 </aside>
}
export function Adjust({sim,apply}:{sim:Result,apply:(v:Config)=>void}){
 const {r,c}=sim
 const [v,set]=useState(c)
 const control=(key:Exclude<keyof Config,'profession'|'runProfession'|'units'|'rates'|'listing'>,name:string,min:number,max:number,step=1)=>
 <label>{name}<input type="number" required min={min} max={max} step={step} value={Number.isNaN(v[key])?'':v[key]} onChange={e=>set({...v,[key]:e.target.valueAsNumber})}/></label>
 return <form onSubmit={e=>{e.preventDefault();apply({...v,runVeins:v.runVeins||0})}}>
 <p>{r.zone} · {r.mob}</p>
 <div className="fieldgrid">
 <label>Kill rate<select value={v.runProfession} onChange={e=>{
  const runProfession=e.target.value as Config['runProfession']
  set({...v,runProfession,runVeins:runProfession==='Skinning + Mining'&&c.runProfession!==runProfession&&v.runVeins===0?NaN:v.runVeins,profession:runProfession==='Auto'?v.profession:runProfession,runKills:v.runKills||Math.round(sim.kills)})
 }}>
 <option value="Auto">Simulate the loop</option>
 {r.skinning.length>0&&<option value="Skinning">Timed run with skinning</option>}
 {sim.options.some(o=>o.name==='Skinning + Mining')&&<option value="Skinning + Mining">Timed Skinning + Mining</option>}
 <option value="None">Timed run without gathering</option></select></label>
 {r.secondTarget&&control('stagShare','Stags (% of kills)',0,100)}
 {v.runProfession==='Skinning + Mining'&&control('runVeins','Veins mined (whole nodes)',0,5000)}
 {v.runProfession!=='Auto'&&<>{control('runKills','Kills recorded',1,50000)}{control('runMinutes','Minutes played',1,1440,.1)}</>}
 </div>
 {v.runProfession!=='Auto'&&<p>Your totals already include travel, competition and gathering. This pace only applies to {v.runProfession==='None'?'no gathering':v.runProfession}. Other options use the settings below.</p>}
 {r.secondTarget&&<p>The other {100-(v.stagShare||0)}% of kills are Child of Tortolla. Custom rates below override the mix.</p>}
 <h3>Loop and sales</h3>
 <div className="fieldgrid">
 {control('seconds','Kill & loot (sec)',1,3600,.1)}{control('spawns','Available spawns',1,500)}
 {control('respawn','Respawn (min)',.1,180,.1)}{control('competition','Lost to competition (%)',0,100)}
 {control('fee','Auction fee (%)',0,100,.1)}{control('gather','Gathering yield (%)',0,500)}
 {control('demand','Daily sales share (%)',0,100,.1)}
 {control('hours','Session length (hr)',.25,24,.25)}
 <div><p>Professions · up to two</p>
 <SkillPicker value={v.profession==='Best'?sim.options[0].name:v.profession} available={sim.options.map(o=>o.name)} select={profession=>set({...v,profession})}/>
 <button type="button" className="textlink" aria-pressed={v.profession==='Best'} onClick={()=>set({...v,profession:'Best'})}>{v.profession==='Best'?'✓ Automatic best setup':'Use best setup'}</button></div>
 </div>
 <p>Expected sales caps your entire session at this share of a typical day’s sales for each item. All listed ignores this limit.</p>
 <h3>Travel and gathering</h3>
 <div className="fieldgrid">
 {control('speed','Speed (yd/sec)',1,35,.1)}{control('terrain','Path length (%)',100,300)}
 {control('availability','Active nodes (%)',0,100)}{control('harvest','Seconds per whole node',0,120,.1)}
 {control('herbMinutes','Herb return (min)',.5,240,.5)}{control('oreMinutes','Ore return (min)',.5,240,.5)}
 {r.mining.length>0&&control('taps','Average taps per vein',1,10,.1)}
 {r.skinning.length>0&&control('skin','Skin time (sec)',0,60,.1)}
 </div>
 <p>Count combat and looting only in kill time. Run at 7 yd/sec or use your average mounted speed. Path length includes terrain detours. Timers and availability are estimates.</p>
 <details><summary>Units per gather</summary>
 <p>Mining shows the average per eligible vein, including extra drops. Enter a value to override the estimate or clear it to restore automatic yields.</p>
 <div className="fieldgrid">{[...r.herbalism,...r.mining].map(([id,label,n])=><label key={id}>{label}<input type="number" min={0} max={30} step="any" placeholder={String(Number((n*(r.mining.some(x=>x[0]===id)?v.taps:1)).toFixed(4)))} value={v.units[id]??''}
 onChange={e=>{const units={...v.units};if(e.target.value==='')delete units[id];else units[id]=e.target.valueAsNumber;set({...v,units})}}/></label>)}</div></details>
 <details><summary>Drop rates and skin yields</summary>
 <p>Use percentages for drops. {r.skinSample?'Enter skin yields as units per 100 skins.':'Some items can drop together.'}</p>
 {([['Drop',weightedLoot(r,'drops',v.stagShare||0)],['Skinning',weightedLoot(r,'skinning',v.stagShare||0)]] as const).map(([kind,rows])=>rows.length>0&&<div key={kind}><h3>{kind} {kind==='Skinning'&&r.skinSample?'(per 100)':'(%)'}</h3><div className="fieldgrid">{rows.map(([id,label,rate])=><label key={id}>{label}<input type="number" min={0} max={kind==='Skinning'&&r.skinSample?500:100} step={0.01} value={v.rates[kind+id]??Number(rate.toFixed(2))} onChange={e=>set({...v,rates:{...v.rates,[kind+id]:Number(e.target.value)}})}/></label>)}</div></div>)}
 </details>
 <p>Gathering yield scales these units. Competition reduces access to creatures and nodes.</p>
 <div className="buttons"><button type="button" onClick={()=>set(defaults(r))}>Reset</button><button className="primary">Apply simulation</button></div>
 </form>
}
