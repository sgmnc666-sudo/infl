import test from 'node:test';
import assert from 'node:assert/strict';
import {accountInput,integerAmount,canWithdraw,withdrawalRevision,transferReference,withdrawalIdPattern} from '../src/lib/withdrawal-validation.ts';
import {bankKey,encryptBank,decryptBank} from '../src/lib/bank-crypto.ts';
const key='a'.repeat(64),otherKey='b'.repeat(64),subject='synthetic:user';
function form(){
  const f=new FormData();f.set('bank','국민은행');f.set('account','123-456-7890');f.set('holder','테스트');return f;
}
test('bank account normalized and masked',()=>{const a=accountInput(form());assert.deepEqual(a,{bank:'국민은행',account:'1234567890',holder:'테스트',last4:'7890',holderMask:'테**'});});
for(const [field,value] of [['bank','invalid bank'],['account','123'],['account','0000000000'],['account','1234a567890'],['holder',''],['holder','a\nb']])
  test('reject invalid account '+field+' '+value,()=>{const f=form();f.set(field,value);assert.equal(accountInput(f),null);});
test('withdrawal amount integer limits',()=>{assert.equal(integerAmount('50000'),50000);assert.equal(integerAmount('2147483647'),2147483647);for(const n of ['49999','1.1','-50000','2147483648','5e4',null])assert.equal(integerAmount(n),null);});
test('recorded won amount uses explicit positive integer',()=>{assert.equal(integerAmount('1',1),1);assert.equal(integerAmount('0',1),null);});
test('available balance cutoff',()=>{assert.equal(canWithdraw('50000'),true);assert.equal(canWithdraw('49999'),false);assert.equal(canWithdraw('-100'),false);assert.equal(canWithdraw('invalid'),false);});
test('request ids and versions',()=>{assert.equal(withdrawalIdPattern.test('00000000-0000-0000-0000-000000000001'),true);assert.equal(withdrawalRevision('0'),0);assert.equal(withdrawalRevision('2147483648'),null);assert.equal(withdrawalRevision('-1'),null);});
test('manual transfer reference required and bounded',()=>{assert.equal(transferReference(' test-ref '),'test-ref');for(const v of ['', 'x'.repeat(121),'a\nb',null])assert.equal(transferReference(v),null);});
test('AES-GCM encryption round trip with different IV per encryption',()=>{
  const a=encryptBank(subject,'1234567890','테스트',key),b=encryptBank(subject,'1234567890','테스트',key);
  assert.notEqual(a,b);assert.equal(a.includes('1234567890'),false);assert.deepEqual(decryptBank(subject,a,key),{account:'1234567890',holder:'테스트'});
});
test('AES-GCM rejects mismatched subject, key and tampered contents',()=>{
  const a=encryptBank(subject,'1234567890','테스트',key),parts=a.split('.');
  const body=Buffer.from(parts[3],'base64url');body[0]^=1;parts[3]=body.toString('base64url');
  assert.throws(()=>decryptBank('other',a,key));assert.throws(()=>decryptBank(subject,a,otherKey));assert.throws(()=>decryptBank(subject,parts.join('.'),key));
});
test('key required and exactly 32 bytes encoded hex',()=>{assert.equal(bankKey(key).length,32);for(const x of [undefined,'bad','0'.repeat(63),'g'.repeat(64)])assert.throws(()=>bankKey(x));});
