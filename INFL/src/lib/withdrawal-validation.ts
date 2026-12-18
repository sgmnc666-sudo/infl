import {MIN_WITHDRAWAL} from './point-validation.ts';
export const banks=['국민은행','신한은행','우리은행','하나은행','NH농협은행','IBK기업은행','SC제일은행','한국씨티은행','카카오뱅크','케이뱅크','토스뱅크','수협은행','우체국','새마을금고','신협','산업은행','부산은행','대구은행(iM뱅크)','경남은행','광주은행','전북은행','제주은행'] as const;
export const withdrawalIdPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function integerAmount(value:unknown,min=MIN_WITHDRAWAL){
  if(typeof value!=='string'||!/^\d{1,10}$/.test(value))return null;
  const n=Number(value);
  return Number.isSafeInteger(n)&&n>=min&&n<=2147483647?n:null;
}
export function accountInput(form:FormData){
  const bank=form.get('bank'),rawAccount=form.get('account'),rawHolder=form.get('holder');
  if(typeof bank!=='string'||!banks.some(b=>b===bank)||typeof rawAccount!=='string'||!/^[-\d\s]+$/.test(rawAccount)||typeof rawHolder!=='string')return null;
  const account=rawAccount.replace(/[-\s]/g,''),holder=rawHolder.trim();
  if(!/^\d{8,20}$/.test(account)||/^0+$/.test(account)||!holder||holder.length>40||/[\x00-\x1F\x7F]/.test(holder))return null;
  const chars=Array.from(holder);
  return {bank,account,holder,last4:account.slice(-4),holderMask:chars[0]+'*'.repeat(Math.max(1,Math.min(10,chars.length-1)))};
}
export function canWithdraw(balance:string|number){try{return BigInt(balance)>=BigInt(MIN_WITHDRAWAL);}catch{return false;}}
export function withdrawalRevision(value:unknown){
  if(typeof value!=='string'||!/^\d{1,10}$/.test(value))return null;
  const revision=Number(value);return revision<=2147483647?revision:null;
}
export function transferReference(value:unknown){
  if(typeof value!=='string')return null;
  const clean=value.trim();return clean&&clean.length<=120&&!/[\x00-\x1F\x7F]/.test(clean)?clean:null;
}
