import data from './data.json'
export type Rates = Record<number,number>
export type History={avg?:number,daily?:number,rate?:number,median?:number,listed?:number}
export type Sales=Record<number,History>
export type Market={sales?:Sales,salesTs?:number,connection?:'direct'|'unconfigured'|'failed',key:string, ts:number,values:Rates,source:"Blizzard"|"Umbral Market"|"Snapshot"}
export const regions=['US','EU']
export const sets=['Normal','PvP','RP','RP-PvP']
export const factions=['Alliance','Horde']
export const initialKey="US-PvP-Alliance"
// On the first visit after the PvP update, keep region and faction.
// Later explicit auction house choices take priority over this default.
export function pvpDefault(previous:string){
 const match=/^(US|EU)-(?:Normal|PvP|RP|RP-PvP)-(Alliance|Horde)$/.exec(previous)
 return match ? match[1]+'-PvP-'+match[2] : initialKey
}
export const markets = regions.flatMap(region=>sets.flatMap((set,i)=>factions.map((faction,j)=>({
  key:[region,set,faction].join('-'), region:region.toLowerCase(), faction:faction.toLowerCase(),
  set:'BADE'[i], ruleset:[2,1,3,15][i], house:[111,110,119,123][i]+(i<2?3:1)*j
}))))
export const traded = data.itemFacts.filter(i=>i[2]!==null).map(i=>Number(i[0]))
export const publicOrigin='https://umbralmarket.com'
export function feedUrl(h:typeof markets[number]){
  return publicOrigin+'/api/forever/v1/items?region='+h.region+'&set='+h.set+'&faction='+h.faction
}
export async function loadMarket(origin:string,key:string,signal:AbortSignal):Promise<Market>{
  const house=markets.find(m=>m.key===key)
  if(!house)throw Error('Invalid market')
  const directFeed=origin===publicOrigin
  const url=directFeed?feedUrl(house):origin+'/api/prices?market='+encodeURIComponent(key)+'&items='+traded.length
  const response=await fetch(url,{signal,credentials:'omit'})
  if(!response.ok)throw Error('Price request failed')
  const data=await response.json()
  const market=directFeed?parseFeed(data,key):validate(data)
  if(market.key!==key)throw Error('Wrong market')
  return market
}
export function validate(m:Market,now=Date.now()/1000):Market{
 if(!Number.isFinite(m.ts)||m.ts<now-86400||m.ts>now+600)throw Error('Invalid auction timestamp')
 const covered=traded.filter(id=>Number.isFinite(m.values[id])&&m.values[id]>0)
 if(covered.length<Math.ceil(traded.length/4))throw Error('Incomplete auction response')
 return m
}
export function parseFeed(feed:{fields:string[],rows:(number|string)[][],ts:number,tsm_ts?:number},key:string):Market{
  const {fields,rows,ts}=feed,values:Rates={},sales:Sales={}
  const id=fields.indexOf("id"),price=fields.indexOf("minp"),variant=fields.indexOf('bkey')
  if([id,price,variant].includes(-1))throw Error('Missing price columns')
  const [avg,daily,rate,median,listed]=['avg_sale','sold_per_day','sale_rate','med','qty'].map(s=>fields.indexOf(s))
  const ids=new Set(traded)
  for (const row of rows){
    const n=Number(row[id]),p=Number(row[price])
    if(ids.has(n)&&!row[variant]&&p>0&&Number.isFinite(p)){
     values[n]=p
     const val=(j:number)=>{
      const x=Number(row[j])
      return j>=0&&row[j]!=null&&row[j]!==''&&Number.isFinite(x)&&x>=0?x:undefined
     }
     const chance=val(rate)
     sales[n]={avg:val(avg)||undefined,daily:val(daily),rate:chance!==undefined&&chance<=1?chance:undefined,median:val(median)||undefined,listed:val(listed)}
    }
  }
  if(!Object.keys(values).length||!(ts>0))throw Error('Empty feed')
  return validate({key,ts,values,sales,salesTs:feed.tsm_ts,source:"Umbral Market"})
}
