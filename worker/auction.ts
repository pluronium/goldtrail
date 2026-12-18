import {markets,parseFeed,traded,validate,type Market,type Rates} from "../lib/market"
type Env={BLIZZARD_CLIENT_ID?:string,BLIZZARD_CLIENT_SECRET?:string}
type House=typeof markets[number]
const pending=new Map<string,Promise<Market>>()
const cache=new Map<string,{until:number,value:Market}>()
let token='',expiry=0
async function checked(url:string,options:RequestInit={}){
 // Workers supports manual redirect handling across compatibility dates.
 // Reject 3xx below without forwarding authentication headers.
 const r=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(8000)})
 if(!r.ok){
  console.warn('Market request failed',new URL(url).hostname,r.status)
  throw Error('Upstream unavailable')
 }
 return r
}
async function direct(h:House,env:Env):Promise<Market>{
 if(!token||Date.now()>=expiry){
  const auth=await checked("https://oauth.battle.net/token",{
   method:'POST',headers:{Authorization:'Basic '+btoa(env.BLIZZARD_CLIENT_ID+':'+env.BLIZZARD_CLIENT_SECRET),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'
  })
  const response=await auth.json() as {access_token:string,expires_in:number}
  if(!response.access_token||!(response.expires_in>0))throw Error('OAuth unavailable')
  token=response.access_token
  expiry=Date.now()+(response.expires_in-60)*1000
 }
 const r=await checked('https://'+h.region+'.api.blizzard.com/data/wow/ruleset/'+h.ruleset+'/auctions/'+h.house+'/commodities?namespace=dynamic-forever-'+h.region,{headers:{Authorization:'Bearer '+token}})
 const body=await r.json() as {auctions:{item:{id:number},unit_price:number}[]}
 const ids=new Set(traded),values:Rates={}
 for (const entry of body.auctions){
  const id=entry.item?.id,p=Number(entry.unit_price)
  if(ids.has(id)&&Number.isFinite(p)&&p>0&&(!values[id]||values[id]>p))values[id]=p
 }
 if(!Object.keys(values).length)throw Error("No offers")
 return validate({source:"Blizzard",connection:"direct",key:h.key,values,ts:Math.floor((Date.parse(r.headers.get("last-modified")||"")||Date.now())/1000)})
}
async function community(h:House):Promise<Market>{
 const res=await checked('https://umbralmarket.com/api/forever/v1/items?region='+h.region+'&set='+h.set+'&faction='+h.faction,{headers:{"User-Agent":"Goldtrail/1.0 (WoW Forever farm planner)"}})
 return parseFeed(await res.json(),h.key)
}
async function read(h:House,env:Env):Promise<Market>{
 const configured=!!(env.BLIZZARD_CLIENT_ID&&env.BLIZZARD_CLIENT_SECRET)
 if(!configured)return {...await community(h),connection:'unconfigured'}
 // Keep official buyouts separate from regional sale estimates.
 const [offers,stats]=await Promise.allSettled([direct(h,env),community(h)])
 if(offers.status==='fulfilled'){
  const extra=stats.status==='fulfilled'?{sales:stats.value.sales,salesTs:stats.value.salesTs}:{}
  return {...offers.value,...extra}
 }
 token=''
 console.warn('Blizzard prices unavailable',h.key,offers.reason?.name==='TimeoutError'?'timeout':'request or validation failed')
 if(stats.status==='fulfilled')return {...stats.value,connection:'failed'}
 throw Error('No usable market data')
}
export async function prices(request:Request,env:Env){
 const key=new URL(request.url).searchParams.get("market")
 const h=markets.find(v=>v.key===key)
 if(!h||request.method!=='GET')return new Response("Invalid market",{status:400})
 const keyForCache=h.key+(env.BLIZZARD_CLIENT_ID&&env.BLIZZARD_CLIENT_SECRET?':primary':':public')
 const existing=cache.get(keyForCache)
 if(existing&&existing.until>Date.now())return Response.json(existing.value,{headers:{'Cache-Control':'no-store'}})
 try{
  let task=pending.get(keyForCache)
  if(!task){
   task=read(h,env).finally(()=>pending.delete(keyForCache))
   pending.set(keyForCache,task)
  }
  const value=await task
  cache.set(keyForCache,{until:Date.now()+3600000,value})
  return Response.json(value,{headers:{'Cache-Control':'no-store'}})
 }catch{return new Response("Unavailable",{status:503,headers:{'Cache-Control':'no-store'}})}
}
