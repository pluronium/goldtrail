import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, appendFileSync } from 'node:fs'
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
const { BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, ...childEnv }=env
if (Boolean(BLIZZARD_CLIENT_ID)!==Boolean(BLIZZARD_CLIENT_SECRET))
  throw Error('Provide both Blizzard secrets or leave both unset.')
const temp=mkdtempSync(join(tmpdir(),'goldtrail-'))
const origin=env.WORKER_ORIGIN || (dry?'https://'+worker+'.example.workers.dev':'')
assert(origin.startsWith('https://'+worker+'.') && origin.endsWith('.workers.dev') && new URL(origin).origin===origin,
  'Set WORKER_ORIGIN to the existing Goldtrail Worker HTTPS origin in GitHub Actions variables.')
try {
  // Bundle locally. The account-wide subdomain lookup in wrangler deploy
  // is unnecessary for an existing Worker with a known workers.dev URL.
  const args=['node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--name',worker,'--outdir',temp]
  execFileSync(process.execPath,args,{stdio:'inherit',env:{
    ...childEnv, WRANGLER_SEND_METRICS:'false'
  }})
  const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'))
  const bindings=[
    {name:'ALLOWED_ORIGIN',type:'plain_text',text:pages.origin},
    {name:'RELEASE',type:'plain_text',text:release}
  ]
  if(BLIZZARD_CLIENT_ID)bindings.push(
    {name:'BLIZZARD_CLIENT_ID',type:'secret_text',text:BLIZZARD_CLIENT_ID},
    {name:'BLIZZARD_CLIENT_SECRET',type:'secret_text',text:BLIZZARD_CLIENT_SECRET}
  )
  const form=new FormData()
  form.set('metadata',JSON.stringify({
    main_module:'index.js',compatibility_date:config.compatibility_date,bindings,
    keep_bindings:BLIZZARD_CLIENT_ID?[]:['secret_text']
  }))
  form.set('index.js',new Blob([readFileSync(join(temp,'index.js'))],{type:'application/javascript+module'}),'index.js')
  if(!dry){
    assert(/^[a-f0-9]{32}$/i.test(CLOUDFLARE_ACCOUNT_ID),'Invalid Cloudflare account ID')
    const upload=await fetch('https://api.cloudflare.com/client/v4/accounts/'+CLOUDFLARE_ACCOUNT_ID+'/workers/scripts/'+worker,{
      method:'PUT',body:form,redirect:'error',signal:AbortSignal.timeout(60000),
      headers:{Authorization:'Bearer '+CLOUDFLARE_API_TOKEN}
    })
    const result=await upload.json()
    // Upstream messages may contain account identifiers. Only log status and numeric error codes.
    if(!upload.ok||!result.success)throw Error('Worker update failed, HTTP '+upload.status+' codes '+(result.errors||[]).map(e=>Number(e.code)).join(','))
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
