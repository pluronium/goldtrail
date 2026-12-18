import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
await mkdir('.wrangler',{recursive:true})
const file='.wrangler/test.mjs'
const result=await build({
  stdin:{contents:"import './tests/check.mjs'; import './tests/api.mjs';",resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'esm',write:false
})
await writeFile(file,result.outputFiles[0].contents)
await import(pathToFileURL(file).href)
