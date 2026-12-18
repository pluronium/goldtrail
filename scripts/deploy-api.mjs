import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import assert from 'node:assert/strict'

const env=process.env
const dry=process.argv.includes('--dry-run')
const pages=new URL(env.PAGES_URL || (dry?'https://example.github.io/goldtrail/':''))
assert.equal(pages.protocol,'https:','Enable HTTPS in Pages settings before deployment')
const id=env.GITHUB_REPOSITORY_ID || (dry?'123':'')
assert(/^\d+$/.test(id),'Missing GitHub repository ID')
const worker='goldtrail-api-'+id
const release=env.GITHUB_SHA || 'dry-run'
if(!dry && env.GITHUB_OUTPUT && !env.CLOUDFLARE_ACCOUNT_ID && !env.CLOUDFLARE_API_TOKEN){
  const note='Cloudflare credentials are absent. Using the public Umbral Market API. No Blizzard credentials are sent to the browser.'
  console.log('::notice::'+note)
  appendFileSync(env.GITHUB_OUTPUT,'api_origin=https://umbralmarket.com\n')
  if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,note+'\n')
  process.exit(0)
}
if (!dry) {
  for(const key of ['CLOUDFLARE_ACCOUNT_ID','CLOUDFLARE_API_TOKEN','GITHUB_SHA','GITHUB_OUTPUT']){
    if (!env[key]) throw Error('Missing '+key+'. See README.md for GitHub Actions setup.')
  }
}
const { BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET, ...childEnv }=env
if (Boolean(BLIZZARD_CLIENT_ID)!==Boolean(BLIZZARD_CLIENT_SECRET))
  throw Error('Provide both Blizzard secrets or leave both unset.')
const temp=mkdtempSync(join(tmpdir(),'goldtrail-'))
const report=join(temp,'wrangler.jsonl')
let origin
try {
  const args=['node_modules/wrangler/bin/wrangler.js','deploy','--name',worker,
    '--var','ALLOWED_ORIGIN:'+pages.origin,'--var','RELEASE:'+release]
  if(BLIZZARD_CLIENT_ID){
    const file=join(temp,'bindings.json')
    writeFileSync(file, JSON.stringify({BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET}),{mode:0o600})
    args.push('--secrets-file',file)
  }else console.log('No new Blizzard bindings supplied. Existing Worker secrets are retained.')
  if(dry)args.push('--dry-run','--outdir','.wrangler/test-build')
  execFileSync(process.execPath,args,{stdio:'inherit',env:{
    ...childEnv, WRANGLER_OUTPUT_FILE_PATH:report, WRANGLER_SEND_METRICS:'false'
  }})
  if(!dry){
    const records=readFileSync(report,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line))
    const record=records.findLast(r=>r.type==='deploy' && r.worker_name===worker)
    const target=record?.targets?.find(url=>url.startsWith('https://'+worker+'.') && url.endsWith('.workers.dev'))
    assert(target && new URL(target).origin===target,'No workers.dev deployment URL. Check your Cloudflare subdomain.')
    origin=target
  }
}finally{
  rmSync(temp,{recursive:true,force:true})
}
if(!dry){
  console.log('Checking the API at', origin)
  for(let i=0;i<12;i++){
    try{
      const response=await fetch(origin+'/api/health',{
        headers:{Origin:pages.origin}, redirect:'error', signal:AbortSignal.timeout(8000)
      })
      assert(response.ok && response.headers.get('access-control-allow-origin')===pages.origin)
      const health=await response.json()
      assert(health.ok && health.release===release)
      break
    }catch{
      if(i===11)throw Error('Worker health check failed. Check workers.dev, HTTPS and ALLOWED_ORIGIN, then rerun the workflow.')
      await pause(5000)
    }
  }
  appendFileSync(env.GITHUB_OUTPUT,'api_origin='+origin+'\n')
  if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,'[Pricing API health]('+origin+'/api/health)\n')
}
