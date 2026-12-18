import { prices } from './auction'

type Env = Parameters<typeof prices>[1] & { ALLOWED_ORIGIN?:string, RELEASE?:string }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname !== '/api/prices' && pathname !== '/api/health')
      return new Response('Not found', {status:404})

    const origin = request.headers.get('Origin')
    // A browser origin includes scheme and host, never the GitHub repository path.
    // CORS limits browser reads. These two endpoints intentionally expose public data.
    if (!env.ALLOWED_ORIGIN || (origin !== null && origin !== env.ALLOWED_ORIGIN))
      return new Response('Forbidden', {status:403, headers:{'Vary':'Origin'}})
    const headers = new Headers({
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Vary': 'Origin',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    })
    if (request.method === 'OPTIONS') return new Response(null,{status:204, headers})
    if (request.method !== 'GET') {
      headers.set('Allow','GET, OPTIONS')
      return new Response('Method not allowed',{status:405,headers})
    }
    if (pathname === '/api/health')
      return Response.json({ok:true,release:env.RELEASE || 'local'}, {headers})
    const response = await prices(request,env)
    headers.set('Content-Type',response.headers.get('Content-Type') || 'text/plain')
    return new Response(response.body,{status:response.status,headers})
  }
}
