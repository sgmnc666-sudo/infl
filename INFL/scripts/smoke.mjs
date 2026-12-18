// Run after npm run build. No credentials or real DB are used.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {prepareStandalone} from './standalone-assets.mjs';
const port=process.env.INFL_SMOKE_PORT||'39124';
const env={...process.env,PORT:port,HOSTNAME:'127.0.0.1',NEXT_TELEMETRY_DISABLED:'1'};
for(const key of ['DATABASE_URL','NEXTAUTH_SECRET','NEXTAUTH_URL','NEXT_PUBLIC_INFL_PREVIEW','INFL_MEMBER_ADMINS','INFL_BANK_ENCRYPTION_KEY','INFL_WITHDRAWAL_ENABLED'])delete env[key];
const server=spawn(process.execPath,[prepareStandalone()],{env,stdio:'inherit'});
const origin='http://127.0.0.1:'+port;
try{
  let ready=false;
  for(let i=0;i<50;i++){
    if(server.exitCode!==null)throw new Error('server exited');
    try{const r=await fetch(origin+'/signup');if(r.ok){ready=true;break;}}catch{}
    await delay(200);
  }
  assert.ok(ready,'server readiness');
  const publicPages=['/','/signup','/login'];
  const protectedPages=['/onboarding','/activity','/manage','/manage/members','/manage/businesses','/manage/campaign-review','/manage/reviews','/manage/points','/manage/withdrawals','/manage/inventory','/manage/applications','/manage/campaigns','/points','/points/withdraw'];
  const uuid='00000000-0000-0000-0000-000000000001';
  const protectedApis=['/api/manage/business-certificate?subject=x&revision=1','/api/manage/withdrawal-account/'+uuid,'/api/review-image/'+uuid+'?revision=1'];
  for(const path of publicPages){
    const r=await fetch(origin+path,{redirect:'manual'});assert.equal(r.status,200,path);console.log('PASS 200',path);
  }
  for(const path of protectedPages){
    const r=await fetch(origin+path,{redirect:'manual'});
    const body=await r.text();
    // Next App Router can stream its loading shell first (HTTP 200), then emit a redirect.
    const direct=[302,303,307,308].includes(r.status)&&r.headers.get('location')?.startsWith('/login?callbackUrl=');
    const streamed=r.status===200&&(body.includes('NEXT_REDIRECT;replace;/login?callbackUrl=')||body.includes('NEXT_REDIRECT;push;/login?callbackUrl='));
    assert.ok(direct||streamed,path+' '+r.status+' '+body.slice(-500));
    console.log('PASS login redirect',path,direct?'HTTP':'streamed');
  }
  for(const path of protectedApis){
    const r=await fetch(origin+path,{redirect:'manual'});assert.equal(r.status,404,path);
    assert.match(r.headers.get('cache-control')||'',/no-store/);console.log('PASS private 404',path);
  }
  const invalid=await fetch(origin+'/apply/test',{redirect:'manual'});const invalidBody=await invalid.text();assert.ok(invalid.status===404||invalid.status===200&&invalidBody.includes('NEXT_HTTP_ERROR_FALLBACK;404'));console.log('PASS unavailable campaign not found');
  const html=await (await fetch(origin+'/signup')).text();
  const css=html.match(/href="(\/_next\/static\/[^"]+\.css)"/)?.[1];
  assert.ok(css,'stylesheet in HTML');
  assert.equal((await fetch(origin+css)).status,200,'standalone stylesheet');
  console.log('PASS standalone CSS');
  console.log('PASS HTTP smoke: '+(publicPages.length+protectedPages.length+protectedApis.length+2)+' checks');
}finally{if(server.exitCode===null){server.kill();await once(server,'exit');}}
