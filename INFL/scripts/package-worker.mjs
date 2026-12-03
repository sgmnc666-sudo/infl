import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const output='dist/server';
const bundle='.open-next/sites-bundle';
execFileSync('node',['node_modules/wrangler/bin/wrangler.js','deploy','--dry-run','--outdir',bundle,'--minify'],{stdio:'inherit'});
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync(output,{recursive:true});
fs.cpSync('.open-next/assets','dist/client',{recursive:true});
fs.cpSync('.openai','dist/.openai',{recursive:true});
fs.cpSync('drizzle','dist/.openai/drizzle',{recursive:true});
fs.copyFileSync(path.join(bundle,'worker.js'),path.join(output,'next.js'));
const rootCache=fs.readdirSync('.open-next/cache',{recursive:true}).find(file=>file.endsWith('/index.cache'));
const page=JSON.parse(fs.readFileSync(path.join('.open-next/cache',rootCache),'utf8'));
if(!page.html) throw Error('Missing prerendered home page');
fs.writeFileSync('dist/client/index.html',page.html);
fs.writeFileSync(path.join(output,'index.js'),`import app from './next.js';
export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if ((request.method==='GET'||request.method==='HEAD') && url.pathname==='/' && !request.headers.has('rsc')) {
    return new Response(request.method==='HEAD'?null:${JSON.stringify(page.html)}, {headers:{'Content-Type':'text/html; charset=utf-8'}});
  }
  return app.fetch(request,env,ctx);
}};`);
