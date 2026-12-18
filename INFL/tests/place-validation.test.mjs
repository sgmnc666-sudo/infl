import test from 'node:test';
import assert from 'node:assert/strict';
import {placeURL,placeProfileInput,placeProfileURL,placeFeedbackInput,PLACE_MISSION} from '../src/lib/place-validation.ts';
import {campaignInput} from '../src/lib/campaign-editor-validation.ts';
const form=(o)=>{const f=new FormData();for(const [k,v] of Object.entries(o))f.set(k,v);return f;};
test('canonical explicit place ID from map and restaurant URLs',()=>{
 for(const url of ['https://map.naver.com/p/entry/place/123?foo=1','https://m.place.naver.com/restaurant/123/home','https://pcmap.place.naver.com/place/123/'])assert.equal(placeURL(url),'https://map.naver.com/p/entry/place/123');
});
for(const url of ['http://map.naver.com/p/entry/place/123','https://naver.me/x','https://map.naver.com.evil.test/p/entry/place/123','https://x@map.naver.com/p/entry/place/123','https://m.place.naver.com/my/123','https://map.naver.com/p/entry/place/0','https://map.naver.com/p/entry/place/12/extra'])
 test('reject unsafe or unsupported URL '+url,()=>assert.equal(placeURL(url),null));
test('place nickname and optional profile consent',()=>{
 assert.deepEqual(placeProfileInput(form({place_nickname:'구로체험1',place_consent:'on'})),{nickname:'구로체험1',profileURL:''});
 for(const name of ['','bad!','a'.repeat(21)])assert.equal(placeProfileInput(form({place_nickname:name,place_consent:'on'})),null);
 assert.equal(placeProfileInput(form({place_nickname:'good'})),null);
});
test('allow only scoped HTTPS public profile URLs',()=>{
 assert.equal(placeProfileURL('https://m.place.naver.com/my/abc/review?foo=x'),'https://m.place.naver.com/my/abc/review');
 assert.equal(placeProfileURL('https://m.place.naver.com/my'),null);
 assert.equal(placeProfileURL('https://m.place.naver.com/restaurant/123/home'),null);
});
test('private feedback never returns a public post URL or key',()=>{
 const f=form({feedback:'가게의 분위기와 서비스에 대한 비공개 의견입니다.',receipt_confirm:'on',private_feedback_confirm:'on',review:'https://example.com'});
 assert.deepEqual(placeFeedbackInput(f),{url:null,key:null,feedback:'가게의 분위기와 서비스에 대한 비공개 의견입니다.'});
 for(const name of ['receipt_confirm','private_feedback_confirm']){const copy=new FormData();for(const [k,v] of f)if(k!==name)copy.set(k,v);assert.equal(placeFeedbackInput(copy),null);}
});
test('place campaign requires canonical URL and consent, overrides public mission',()=>{
 const f=form({title:'매장',area:'구로',region:'서울',address:'주소',hours:'시간',category:'맛집',channel:'플레이스',benefit:'체험',description:'소개',mission:'공개 리뷰 요구 문구',capacity:'2',starts_at:'2090-01-01T10:00',closes_at:'2090-01-02T10:00',selection_at:'2090-01-03T10:00',visit_starts_at:'2090-01-04T10:00',visit_ends_at:'2090-01-05T10:00',review_due_at:'2090-01-06T10:00',place_url:'https://m.place.naver.com/restaurant/123/home',place_policy:'on'});
 const draft=campaignInput(f);assert.equal(draft.mission,PLACE_MISSION);assert.equal(draft.placeURL,'https://map.naver.com/p/entry/place/123');
 f.delete('place_policy');assert.equal(campaignInput(f),null);f.set('place_policy','on');f.set('place_url','https://naver.me/short');assert.equal(campaignInput(f),null);
});
