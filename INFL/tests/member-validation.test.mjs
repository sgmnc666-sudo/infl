import test from 'node:test';
import assert from 'node:assert/strict';
import {validBusinessNumber,certificateType,creatorInput,canCreate,canOperate,MAX_CERTIFICATE_BYTES} from '../src/lib/member-validation.ts';

const roles=[
  [null,false,false],
  [{role:'creator',status:'active'},true,false],
  [{role:'business',status:'pending'},false,false],
  [{role:'business',status:'rejected'},false,false],
  [{role:'business',status:'approved'},false,true],
];
for(const [profile,creator,operator] of roles) test('role: '+JSON.stringify(profile),()=>{
  assert.equal(canCreate(profile),creator); assert.equal(canOperate(profile,false),operator);
  assert.equal(canOperate(profile,true),true);
});
test('synthetic registration number checksum and normalization',()=>{
  assert.equal(validBusinessNumber('123-45-67891'),'1234567891');
  assert.equal(validBusinessNumber('123-45-67890'),null);
  assert.equal(validBusinessNumber('0000000000'),null);
  assert.equal(validBusinessNumber('abc1234567891'),null);
});
test('certificate signature validation',()=>{
  assert.equal(certificateType(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])),'image/png');
  assert.equal(certificateType(Uint8Array.from([255,216,255,0,0,0,0,0,0,0,255,217])),'image/jpeg');
  assert.equal(certificateType(new TextEncoder().encode('<html>not image</html>')),null);
  assert.equal(certificateType(new Uint8Array(MAX_CERTIFICATE_BYTES+1)),null);
});
function form(){const f=new FormData();for(const [k,v] of Object.entries({name:'테스트',phone:'010-1234-5678',email:'test@example.com',region:'서울 관악구',category:'맛집',instagram:'https://instagram.com/test/',consent:'on'}))f.set(k,v);return f;}
test('creator: valid',()=>assert.equal(creatorInput(form())?.phone,'01012345678'));
test('creator: no channel',()=>{const f=form();f.delete('instagram');assert.equal(creatorInput(f),null);});
test('creator: wrong channel',()=>{const f=form();f.set('instagram','https://blog.naver.com/test');assert.equal(creatorInput(f),null);});
test('creator: consent and phone required',()=>{const f=form();f.delete('consent');assert.equal(creatorInput(f),null);const g=form();g.set('phone','123');assert.equal(creatorInput(g),null);});
