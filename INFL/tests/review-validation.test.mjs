import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPost,reviewInput,reviewImageType,reviewWindow,parseRevision,MAX_REVIEW_IMAGE_BYTES} from '../src/lib/review-validation.ts';
test('Instagram post link is canonical and ignores tracking',()=>{
  assert.deepEqual(reviewPost('https://instagram.com/p/Abc_123/?igsh=xyz','인스타그램'),{url:'https://www.instagram.com/p/Abc_123/',key:'instagram:Abc_123'});
});
test('Instagram reel and post share the content key where code is identical',()=>{
  assert.equal(reviewPost('https://www.instagram.com/reel/Abc_123/','인스타그램')?.key,'instagram:Abc_123');
});
test('Naver desktop and mobile URL canonicalization',()=>{
  assert.equal(reviewPost('https://m.blog.naver.com/TestBlog/1234567?foo=y','블로그')?.key,'naver:testblog:1234567');
  assert.equal(reviewPost('https://blog.naver.com/PostView.naver?blogId=TestBlog&logNo=1234567','블로그')?.url,'https://blog.naver.com/TestBlog/1234567');
});
for(const [url,channel] of [
  ['https://instagram.com/user/','인스타그램'],['https://instagram.com/p/','인스타그램'],
  ['https://instagram.com/p/abc/extra','인스타그램'],['https://blog.naver.com/user','블로그'],
  ['https://blog.naver.com/user/abc','블로그'],['https://blog.naver.com/PostView.naver?blogId=user','블로그'],
  ['https://blog.naver.com/user/123','인스타그램'],['https://instagram.com/reel/abc','블로그'],
  ['https://instagram.com.evil.example/p/abc','인스타그램'],['http://instagram.com/p/abc','인스타그램'],
  ['https://user@instagram.com/p/abc','인스타그램'],['https://instagram.com/p/abc','플레이스']
])test('reject non-post or wrong channel '+url+' '+channel,()=>assert.equal(reviewPost(url,channel),null));
test('all review confirmations required',()=>{
  const form=new FormData();form.set('review','https://instagram.com/p/abc/');
  for(const k of ['mission','disclosure','public'])form.set(k,'on');
  assert.ok(reviewInput(form,'인스타그램'));
  for(const k of ['mission','disclosure','public']){form.delete(k);assert.equal(reviewInput(form,'인스타그램'),null);form.set(k,'on');}
});
test('PNG/JPEG evidence size and signature',()=>{
  assert.equal(reviewImageType(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])),'image/png');
  assert.equal(reviewImageType(Uint8Array.from([255,216,255,0,0,0,0,0,0,0,255,217])),'image/jpeg');
  assert.equal(reviewImageType(new TextEncoder().encode('<html>bad file</html>')),null);
  assert.equal(reviewImageType(new Uint8Array(MAX_REVIEW_IMAGE_BYTES+1)),null);
});
test('first submission respects campaign deadline and revision respects separate deadline',()=>{
  const now=Date.parse('2026-12-18T00:00:00Z'),past='2026-12-17T00:00:00Z',future='2026-12-19T00:00:00Z';
  assert.equal(reviewWindow('visited',past,future,now),false);
  assert.equal(reviewWindow('visited',future,past,now),true);
  assert.equal(reviewWindow('revision',past,future,now),true);
  assert.equal(reviewWindow('revision',future,past,now),false);
  assert.equal(reviewWindow('complete',future,future,now),false);
  assert.equal(reviewWindow('visited',null,null,now),true);
  assert.equal(reviewWindow('visited','invalid',null,now),false);
});
test('version numbers reject malformed and overflow values',()=>{
  assert.equal(parseRevision('0'),0);assert.equal(parseRevision('3'),3);
  for(const v of [null,'-1','1.5','abc','2147483648',1])assert.equal(parseRevision(v),null);
});
