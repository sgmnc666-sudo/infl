// Real source SQL on isolated in-memory PostgreSQL (PGlite) and SQLite.
// Authentication transport + Cloudflare/Neon clients are adapters, not live services.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {PGlite} from '@electric-sql/pglite';
import ts from 'typescript';
import {randomUUID} from 'node:crypto';

const root=resolve(import.meta.dirname,'..');
const file=(p)=>readFileSync(resolve(root,p),'utf8');
const migrations=['db/schema.sql',...readdirSync(resolve(root,'db/migrations')).sort().map(n=>'db/migrations/'+n)];
const fixtures=readdirSync(resolve(root,'db/tests')).sort().map(n=>'db/tests/'+n);
test('all PostgreSQL migrations and rollback regression fixtures',async()=>{
  const pg=new PGlite();
  try{
    for(const p of migrations)await pg.exec(file(p));
    for(const p of fixtures)await pg.exec(file(p));
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM infl_campaigns')).rows[0].n,0);
  }finally{await pg.close();}
});

test('source integration: member approval → campaign → application → review → points → withdrawal → dashboard',async(t)=>{
  const pg=new PGlite(),sqlite=new DatabaseSync(':memory:');
  const oldEnv={...process.env};
  let actor=null;
  const redirect=(path)=>{throw Object.assign(new Error(path),{kind:'redirect',path});};
  const notFound=()=>{throw Object.assign(new Error('not found'),{kind:'notFound'});};
  const d1={prepare(sql){let args=[];return {bind(...values){args=values;return this;},async all(){return {results:sqlite.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}};}};}};
  const neon=()=>async(strings,...values)=>{
    const query=strings.reduce((s,x,i)=>s+(i?'$'+i:'')+x,'');
    return (await pg.query(query,values)).rows;
  };
  const cache=new Map(),native=createRequire(import.meta.url);
  function source(path){
    path=resolve(path);if(!existsSync(path))path+='.ts';
    if(cache.has(path))return cache.get(path).exports;
    const mod={exports:{}};cache.set(path,mod);
    const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
    function local(id){
      if(id==='server-only')return {};
      if(id==='next/navigation')return {redirect,notFound};
      if(id==='next/cache')return {revalidatePath(){}};
      if(id==='next-auth')return {getServerSession:async()=>actor?{user:{id:actor,name:actor}}:null};
      if(id==='@opennextjs/cloudflare')return {getCloudflareContext:()=>({env:{DB:d1}})};
      if(id==='@neondatabase/serverless')return {neon};
      if(id==='@/lib/auth'||id==='./auth')return {authOptions:{}};
      if(id.startsWith('@/'))return source(resolve(root,'src',id.slice(2)));
      if(id.startsWith('.'))return source(resolve(dirname(path),id));
      return native(id);
    }
    new Function('require','module','exports',code)(local,mod,mod.exports);return mod.exports;
  }
  const lib=(p)=>source(resolve(root,'src/lib',p));
  const app=(p)=>source(resolve(root,'src/app',p));
  const form=(fields)=>{const f=new FormData();for(const [k,v] of Object.entries(fields))f.set(k,String(v));return f;};
  const expectRedirect=(fn,path)=>assert.rejects(fn,e=>e.kind==='redirect'&&e.path===path);
  try{
    process.env.NEXTAUTH_SECRET='synthetic-secret';
    process.env.DATABASE_URL='synthetic-local';
    process.env.INFL_MEMBER_ADMINS='test:admin';
    process.env.INFL_WITHDRAWAL_ENABLED='1';
    process.env.INFL_BANK_ENCRYPTION_KEY='a'.repeat(64);
    for(const p of migrations)await pg.exec(file(p));
    for(const p of readdirSync(resolve(root,'drizzle')).filter(n=>n.endsWith('.sql')).sort())sqlite.exec(file('drizzle/'+p));
    const directory=lib('member-directory'),profiles=lib('member-profiles'),access=lib('member-access');
    const campaigns=lib('campaign-catalog'),actions=app('activity/actions'),reviews=lib('reviews'),points=lib('points'),withdrawals=lib('withdrawals'),dashboard=lib('admin-dashboard');
    const admin='test:admin',business='test:business',creator='test:creator',referrer='test:referrer';
    const creatorData=(name,phone)=>({name,phone,email:name+'@example.invalid',region:'구로',category:'맛집',instagram:'https://instagram.com/'+name+'/',blog:''});
    for(const id of [admin,business,creator,referrer])await directory.registerMember(id,'test',id);
    await t.test('unauthenticated and wrong-role access; D1 member/approval',async()=>{
      await expectRedirect(()=>access.requireOperator('/manage'),'/login?callbackUrl=%2Fmanage');
      assert.equal(await profiles.getProfile(creator),null);
      assert.equal(await profiles.registerCreator(referrer,creatorData('referrer','01011112222')),true);
      const referral=await lib('referrals').creatorReferral(referrer);
      assert.equal(await profiles.registerCreator(creator,creatorData('creator','01033334444'),referral.code),true);
      assert.equal(await profiles.submitBusiness(business,'synthetic business','1234567890','image/png','dGVzdA=='),true);
      actor=business;await expectRedirect(()=>access.requireOperator('/manage'),'/onboarding?role=business');
      actor=creator;await assert.rejects(()=>dashboard.dashboardData(),e=>e.kind==='notFound');
      await assert.rejects(()=>dashboard.adminCampaigns('all',1),e=>e.kind==='notFound');
      await assert.rejects(()=>dashboard.adminApplications('all',1,''),e=>e.kind==='notFound');
      assert.equal(await profiles.reviewBusiness(business,0,admin,true,''),true);
      actor=business;assert.equal((await access.requireOperator('/manage')).id,business);
      actor=admin;assert.equal((await dashboard.dashboardData()).members.business_approved,'1');
    });
    const cid='integration-campaign',now=Date.now(),at=(days)=>new Date(now+days*86400000).toISOString();
    const draft={title:'synthetic campaign',area:'구로',region:'서울',address:'테스트',hours:'테스트',category:'맛집',channel:'인스타그램',benefit:'테스트',description:'테스트',mission:'테스트',capacity:1,starts:at(1),closes:at(2),selection:at(3),visitStarts:at(4),visitEnds:at(8),reviewDue:at(9)};
    let aid,visit;
    await t.test('campaign approval, public visibility and applicant duplicate guard',async()=>{
      assert.equal(await campaigns.createCampaign(cid,business,draft,'image/png','dGVzdA=='),true);
      assert.equal(await campaigns.publicCampaign(cid),null);
      assert.equal((await campaigns.pendingCampaigns(1)).length,1);
      assert.equal(await campaigns.decideCampaign(cid,0,admin,true,''),true);
      assert.equal(await campaigns.publicCampaign(cid),null);
      // Simulate the scheduled recruitment phase on disposable data.
      await pg.query("UPDATE infl_campaign_details SET starts_at=$1 WHERE campaign_id=$2",[at(-1),cid]);
      assert.equal((await campaigns.publicCatalog()).length,1);
      assert.equal((await campaigns.publicCampaign(cid)).open,true);
      actor=creator;
      visit=lib('application-validation').localVisitInput(at(5));
      const f=form({nickname:'creator',motivation:'a'.repeat(60),content_plan:'b'.repeat(60),visit1:visit,companions:0,consent:'on'});
      await expectRedirect(()=>actions.apply(cid,f),'/activity?message=sent');
      await expectRedirect(()=>actions.apply(cid,f),'/activity?message=duplicate');
      aid=(await pg.query('SELECT id FROM infl_applications WHERE subject=$1',[creator])).rows[0].id;
      assert.ok(aid);
    });
    await t.test('selection permission, booking, visit and review workflow',async()=>{
      // Move synthetic recruitment close and selection dates into the past.
      await pg.query('UPDATE infl_campaigns SET closes_at=$1 WHERE id=$2',[at(-0.5),cid]);
      await pg.query('UPDATE infl_campaign_details SET selection_at=$1 WHERE campaign_id=$2',[at(-0.25),cid]);
      actor=creator;await expectRedirect(()=>actions.operatorAction(form({id:aid,intent:'select'})),'/onboarding?role=business');
      actor=admin;await expectRedirect(()=>actions.operatorAction(form({id:aid,intent:'select'})),'/manage?message=changed');
      actor=business;await expectRedirect(()=>actions.operatorAction(form({id:aid,intent:'select'})),'/manage?message=updated');
      actor=creator;await expectRedirect(()=>actions.memberAction(form({id:aid,intent:'reserve',visit})),'/activity?message=updated');
      actor=business;
      const v=(await pg.query('SELECT visit_at FROM infl_applications WHERE id=$1',[aid])).rows[0].visit_at;
      await expectRedirect(()=>actions.operatorAction(form({id:aid,intent:'confirm',expected_visit:new Date(v).toISOString()})),'/manage?message=updated');
      await pg.query('UPDATE infl_applications SET visit_at=$1 WHERE id=$2',[at(-0.1),aid]);
      await expectRedirect(()=>actions.operatorAction(form({id:aid,intent:'visit',expected_visit:at(-0.1)})),'/manage?message=updated');
      const post={url:'https://www.instagram.com/p/test/',key:'instagram:test'};
      assert.equal(await reviews.submitReview(aid,creator,0,'인스타그램',post,{type:'image/png',base64:'dGVzdA==',sha256:'a'.repeat(64)}),true);
      assert.equal(await reviews.submitReview(aid,creator,0,'인스타그램',post,null),false);
      assert.equal((await reviews.reviewQueue(1,'all')).length,1);
      assert.equal(await reviews.decideReview(aid,1,business,false,true,'',false),true);
      assert.equal(await reviews.decideReview(aid,1,business,false,true,'',false),false);
      assert.equal((await points.pointSummary(referrer)).balance,'5000');
      assert.equal((await points.pointHistory(referrer,0,1)).length,1);
    });
    await t.test('point funding, withdrawal debit/refund, admin metrics',async()=>{
      // Synthetic additional approved referral records to reach the 50k limit.
      for(let n=0;n<9;n++){
        const invitee='synthetic-'+n;
        const row=(await pg.query("INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,status) VALUES($1,$2,'test','https://instagram.com/test/','complete') RETURNING id",[cid,invitee])).rows[0];
        await pg.query('INSERT INTO infl_first_review_approval(invitee_subject,application_id,referrer_subject,eligible) VALUES($1,$2,$3,true)',[invitee,row.id,referrer]);
        await pg.query("INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,reason,actor_subject) VALUES($1,'referral_reward',5000,$2,$3,$4,'synthetic',$5)",[referrer,'referral:'+invitee,invitee,row.id,admin]);
      }
      assert.equal((await points.pointSummary(referrer)).balance,'50000');
      assert.equal(await withdrawals.saveBank(referrer,{bank:'국민은행',account:'1234567890',holder:'테스트',last4:'7890',holderMask:'테**'}),true);
      const bank=await withdrawals.getBank(referrer),rid=randomUUID();
      assert.equal(await withdrawals.requestWithdrawal(rid,referrer,50000,bank.revision),true);
      assert.equal((await points.pointSummary(referrer)).balance,'0');
      actor=admin;
      const before=await dashboard.dashboardData();
      assert.equal(before.members.total,'4');assert.equal(before.campaigns.total,'1');assert.equal(before.applications.complete,'10');
      assert.equal(before.reviews.pending,'0');assert.equal(before.points.net_balance,'0');assert.equal(before.withdrawals.pending,'1');
      assert.equal((await dashboard.adminCampaigns('approved',1)).length,1);
      assert.equal((await dashboard.adminApplications('complete',1,cid)).length,10);
      assert.equal(await withdrawals.decideWithdrawal(rid,0,admin,'reject','test',null,null,true),true);
      assert.equal((await points.pointSummary(referrer)).balance,'50000');
      assert.equal((await dashboard.dashboardData()).withdrawals.rejected,'1');
    });
    await t.test('place channel: profile, approval policy, receipt-only private feedback, duplicate detection',async()=>{
      const placeProfiles=lib('place-profiles'),place='integration-place';
      const draftPlace={...draft,channel:'플레이스',mission:lib('place-validation').PLACE_MISSION,placeURL:'https://map.naver.com/p/entry/place/123'};
      assert.equal(await placeProfiles.savePlaceProfile(business,{nickname:'business',profileURL:''}),false);
      assert.equal(await placeProfiles.savePlaceProfile(creator,{nickname:'creator1',profileURL:''}),true);
      assert.equal((await placeProfiles.getPlaceProfile(creator)).nickname,'creator1');
      assert.equal(await campaigns.createCampaign(place,business,draftPlace,'image/png','dGVzdA=='),true);
      assert.equal(await campaigns.decideCampaign(place,0,admin,true,''),false);
      assert.equal(await campaigns.decideCampaign(place,0,admin,true,'',true),true);
      await pg.query("UPDATE infl_campaign_details SET starts_at=$1 WHERE campaign_id=$2",[at(-1),place]);
      const f=form({nickname:'creator',motivation:'a'.repeat(60),content_plan:'b'.repeat(60),visit1:visit,companions:0,consent:'on'});
      actor=referrer;await expectRedirect(()=>actions.apply(place,f),'/apply/'+place+'?message=invalid');
      actor=creator;await expectRedirect(()=>actions.apply(place,f),'/activity?message=sent');
      const application=(await pg.query('SELECT id,place_nickname,channel_url FROM infl_applications WHERE campaign_id=$1',[place])).rows[0];
      assert.equal(application.place_nickname,'creator1');assert.equal(application.channel_url,'');
      await pg.query("UPDATE infl_applications SET status='visited' WHERE id=$1",[application.id]);
      const feedback={url:null,key:null,feedback:'실제 방문한 매장의 이용 경험을 비공개로 전달합니다.'};
      const image={type:'image/png',base64:'dGVzdA==',sha256:'a'.repeat(64)};
      assert.equal(await reviews.submitReview(application.id,creator,0,'플레이스',feedback,null),false);
      assert.equal(await reviews.submitReview(application.id,creator,0,'플레이스',{url:'https://instagram.com/p/a/',key:'instagram:a'},image),false);
      assert.equal(await reviews.submitReview(application.id,creator,0,'플레이스',feedback,image),true);
      const queue=await reviews.reviewQueue(1,'플레이스');
      assert.equal(queue.length,1);assert.equal(queue[0].post_url,null);assert.equal(queue[0].public_confirmed,false);assert.equal(queue[0].feedback_note,feedback.feedback);assert.equal(queue[0].duplicate_image,true);
      assert.equal(await reviews.decideReview(application.id,1,business,false,true,'',false),false);
      assert.equal(await reviews.decideReview(application.id,1,admin,true,true,'',false),false);
      assert.equal(await reviews.decideReview(application.id,1,admin,true,true,'',true),true);
      // Creator had already received a first-approval milestone: no duplicate referral reward.
      assert.equal((await points.pointSummary(referrer)).balance,'50000');
      actor=admin;
      assert.equal((await dashboard.adminCampaigns('approved',1)).length,2);
    });
  }finally{
    for(const key of Object.keys(process.env))if(!(key in oldEnv))delete process.env[key];
    for(const [k,v] of Object.entries(oldEnv))process.env[k]=v;
    sqlite.close();await pg.close();
  }
});
