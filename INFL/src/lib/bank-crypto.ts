// Server-only usage: never import from client components.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export function bankKey(raw:string|undefined){
  if(!raw||!/^[0-9a-fA-F]{64}$/.test(raw))throw new Error('Bank encryption key unavailable');
  return Buffer.from(raw,'hex');
}
const aad=(subject:string)=>Buffer.from('infl-bank-v1:'+subject,'utf8');
export function encryptBank(subject:string,account:string,holder:string,rawKey:string|undefined){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',bankKey(rawKey),iv);
  cipher.setAAD(aad(subject));
  const encrypted=Buffer.concat([cipher.update(JSON.stringify({account,holder}),'utf8'),cipher.final()]);
  return ['v1',iv.toString('base64url'),cipher.getAuthTag().toString('base64url'),encrypted.toString('base64url')].join('.');
}
export function decryptBank(subject:string,value:string,rawKey:string|undefined){
  const [version,iv,tag,body,...rest]=value.split('.');
  if(version!=='v1'||!iv||!tag||!body||rest.length)throw new Error('Invalid encrypted account');
  const decipher=createDecipheriv('aes-256-gcm',bankKey(rawKey),Buffer.from(iv,'base64url'));
  decipher.setAAD(aad(subject));decipher.setAuthTag(Buffer.from(tag,'base64url'));
  const plain=JSON.parse(Buffer.concat([decipher.update(Buffer.from(body,'base64url')),decipher.final()]).toString('utf8')) as {account:unknown;holder:unknown};
  if(typeof plain.account!=='string'||!/^\d{8,20}$/.test(plain.account)||typeof plain.holder!=='string'||!plain.holder||plain.holder.length>40||/[\x00-\x1F\x7F]/.test(plain.holder))throw new Error('Invalid decrypted account');
  return {account:plain.account,holder:plain.holder};
}
