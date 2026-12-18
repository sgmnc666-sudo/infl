import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeReferralCode,pointsPeriod,estimatePending,ledgerId,REFERRAL_REWARD,MIN_WITHDRAWAL} from '../src/lib/point-validation.ts';
test('optional code and normalized uppercase',()=>{
  assert.equal(normalizeReferralCode(null),'');assert.equal(normalizeReferralCode('  '),'');
  assert.equal(normalizeReferralCode(' abcdef0123456789 '),'ABCDEF0123456789');
});
test('malformed codes rejected',()=>{for(const c of ['abc','G'.repeat(16),'A'.repeat(17),'A B C',123])assert.equal(normalizeReferralCode(c),null);});
test('points policy constants',()=>{assert.equal(REFERRAL_REWARD,5000);assert.equal(MIN_WITHDRAWAL,50000);});
test('pending is an estimate, never below zero',()=>{
  assert.equal(estimatePending(3,1),10000);assert.equal(estimatePending(1,3),0);
  assert.equal(estimatePending(-1,0),0);assert.equal(estimatePending(1.5,0),0);assert.equal(estimatePending(NaN,0),0);
});
test('period filter allowlist',()=>{assert.equal(pointsPeriod('30'),'30');assert.equal(pointsPeriod('90'),'90');assert.equal(pointsPeriod('100'),'all');});
test('bigint ledger id validation',()=>{
  assert.equal(ledgerId('9223372036854775807'),'9223372036854775807');
  for(const v of ['0','-1','01','9223372036854775808','1.5','foo',123,null])assert.equal(ledgerId(v),null);
});
