import {allowedChannel} from './channel-validation.ts';
import {certificateType} from './member-validation.ts';
export const MAX_REVIEW_IMAGE_BYTES=512*1024;
export const REVISION_GRACE_DAYS=7;
export const applicationIdPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function reviewPost(value:unknown,channel:string){
  const safe=allowedChannel(value,channel);
  if(!safe)return null;
  const url=new URL(safe);
  if(channel==='인스타그램'){
    const match=/^\/(p|reel|tv)\/([A-Za-z0-9_-]{1,100})\/?$/.exec(url.pathname);
    if(!match)return null;
    return {url:'https://www.instagram.com/'+match[1]+'/'+match[2]+'/',key:'instagram:'+match[2]};
  }
  if(channel==='블로그'){
    const match=/^\/([A-Za-z0-9_-]{1,100})\/(\d{1,25})\/?$/.exec(url.pathname);
    const blog=match?.[1]??(url.pathname==='/PostView.naver'?url.searchParams.get('blogId'):null);
    const post=match?.[2]??(url.pathname==='/PostView.naver'?url.searchParams.get('logNo'):null);
    if(!blog||!post||!/^[A-Za-z0-9_-]{1,100}$/.test(blog)||!/^\d{1,25}$/.test(post))return null;
    return {url:'https://blog.naver.com/'+blog+'/'+post,key:'naver:'+blog.toLowerCase()+':'+post};
  }
  return null;
}
export function reviewInput(form:FormData,channel:string){
  const post=reviewPost(form.get('review'),channel);
  if(!post||form.get('mission')!=='on'||form.get('disclosure')!=='on'||form.get('public')!=='on')return null;
  return post;
}
export function reviewImageType(bytes:Uint8Array){
  return bytes.length<=MAX_REVIEW_IMAGE_BYTES?certificateType(bytes):null;
}
export function reviewWindow(status:string,due:string|null|undefined,resubmitDue:string|null|undefined,now=Date.now()){
  if(status!=='visited'&&status!=='revision')return false;
  const end=status==='revision'?resubmitDue:due;
  if(!end)return true;
  const time=Date.parse(end);
  return Number.isFinite(time)&&now<=time;
}
export function parseRevision(value:unknown){
  if(typeof value!=='string'||!/^\d{1,10}$/.test(value))return null;
  const revision=Number(value);
  return Number.isSafeInteger(revision)&&revision<=2147483647?revision:null;
}
