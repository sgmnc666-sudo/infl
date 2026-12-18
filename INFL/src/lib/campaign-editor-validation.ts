import {PLACE_CHANNEL,PLACE_MISSION,placeURL} from './place-validation.ts';
import {categories, certificateType} from './member-validation.ts';
export const MAX_CAMPAIGN_IMAGE_BYTES=512*1024;
export const campaignChannels=['인스타그램','블로그',PLACE_CHANNEL] as const;
export function campaignImageType(bytes:Uint8Array) {
  return bytes.length<=MAX_CAMPAIGN_IMAGE_BYTES?certificateType(bytes):null;
}
export function parseSeoulTime(value:unknown) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
  const date=new Date(value+':00+09:00');
  if(!Number.isFinite(date.getTime())) return null;
  const local=new Date(date.getTime()+9*60*60*1000).toISOString().slice(0,16);
  return local===value?date.toISOString():null;
}
export function campaignInput(form:FormData, now=Date.now()) {
  const read=(key:string,max:number)=>{const v=form.get(key);return typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;};
  const title=read('title',100),area=read('area',100),region=read('region',100),address=read('address',200),hours=read('hours',200);
  const category=read('category',30),channel=read('channel',30),benefit=read('benefit',300),description=read('description',2000),mission=channel===PLACE_CHANNEL?PLACE_MISSION:read('mission',2000);
  const place=channel===PLACE_CHANNEL?placeURL(form.get('place_url')):null;
  const count=read('capacity',4),capacity=count&&/^\d+$/.test(count)?Number(count):0;
  const starts=parseSeoulTime(form.get('starts_at')),closes=parseSeoulTime(form.get('closes_at')),selection=parseSeoulTime(form.get('selection_at'));
  const visitStarts=parseSeoulTime(form.get('visit_starts_at')),visitEnds=parseSeoulTime(form.get('visit_ends_at')),reviewDue=parseSeoulTime(form.get('review_due_at'));
  if(!title||!area||!region||!address||!hours||!category||!categories.some(c=>c===category)||
    !channel||!campaignChannels.some(c=>c===channel)||(channel===PLACE_CHANNEL&&(!place||form.get('place_policy')!=='on'))||!benefit||!description||!mission||capacity<1||capacity>1000||
    !starts||!closes||!selection||!visitStarts||!visitEnds||!reviewDue||Date.parse(starts)<=now||
    !(starts<closes&&closes<=selection&&selection<=visitStarts&&visitStarts<visitEnds&&visitEnds<=reviewDue))
    return null;
  return {title,area,region,address,hours,category,channel,benefit,description,mission,capacity,starts,closes,selection,visitStarts,visitEnds,reviewDue,placeURL:place};
}
export function canEditCampaign(status:string) {return status==='pending'||status==='rejected';}
export const campaignIdPattern=/^[a-z0-9-]{1,80}$/i;
