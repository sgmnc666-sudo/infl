export const REFERRAL_REWARD=5000;
export const MIN_WITHDRAWAL=50000;
export function normalizeReferralCode(value:unknown){
  if(value===null||value===undefined||value==='')return '';
  if(typeof value!=='string')return null;
  const code=value.trim().toUpperCase();
  return code===''||/^[A-F0-9]{16}$/.test(code)?code:null;
}
export function pointsPeriod(value:unknown):'all'|'30'|'90'{
  return value==='30'||value==='90'?value:'all';
}
export function estimatePending(invites:number,firstApprovals:number){
  if(!Number.isSafeInteger(invites)||!Number.isSafeInteger(firstApprovals)||invites<0||firstApprovals<0)return 0;
  return Math.max(0,invites-firstApprovals)*REFERRAL_REWARD;
}
export function ledgerId(value:unknown){
  return typeof value==='string'&&/^[1-9]\d{0,18}$/.test(value)&&BigInt(value)<=9223372036854775807n?value:null;
}
