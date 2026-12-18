import {parseSeoulTime} from './campaign-editor-validation.ts';
export const MAX_COMPANIONS=3;
type VisitWindow={visitStartsAt?:string;visitEndsAt?:string};

export function validVisit(value:unknown,window:VisitWindow,now=Date.now()) {
  const iso=parseSeoulTime(value);
  if(!iso) return null;
  const time=Date.parse(iso);
  if(time<=now|| (window.visitStartsAt&&time<Date.parse(window.visitStartsAt)) ||
    (window.visitEndsAt&&time>Date.parse(window.visitEndsAt))) return null;
  return iso;
}
export function applicationInput(form:FormData,window:VisitWindow,now=Date.now()) {
  const read=(key:string)=>{const v=form.get(key);return typeof v==='string'?v.trim():'';};
  const nickname=read('nickname'),motivation=read('motivation'),contentPlan=read('content_plan'),count=read('companions');
  if(!nickname||nickname.length>40||motivation.length<50||motivation.length>300||contentPlan.length<50||contentPlan.length>500||
    !/^\d+$/.test(count)||Number(count)>MAX_COMPANIONS||form.get('consent')!=='on') return null;
  const visits:string[]=[];
  for(const key of ['visit1','visit2','visit3']){
    const raw=read(key);
    if(!raw){if(key==='visit1')return null;continue;}
    if(key==='visit3'&&visits.length!==2)return null;
    const date=validVisit(raw,window,now);
    if(!date||visits.includes(date))return null;
    visits.push(date);
  }
  return {nickname,motivation,contentPlan,companions:Number(count),visits};
}
export const occupiedStatuses=['selected','requested','confirmed','visited','submitted','revision','complete'] as const;
export function isOccupied(status:string){return occupiedStatuses.some(s=>s===status);}
export function activityGroup(status:string){
  if(status==='pending')return 'pending';
  if(['selected','requested','confirmed'].includes(status))return 'selected';
  if(['visited','submitted','revision'].includes(status))return 'review';
  if(status==='complete')return 'complete';
  return 'inactive';
}
export function mayCancel(status:string,visitAt:string|null,window:VisitWindow,now=Date.now()){
  if(!['pending','selected','requested','confirmed'].includes(status))return false;
  if(visitAt&&Date.parse(visitAt)<=now)return false;
  return !window.visitEndsAt||Date.parse(window.visitEndsAt)>now;
}
export function localVisitInput(value?:string|null){
  if(!value)return '';
  const date=new Date(value);
  return Number.isFinite(date.getTime())?new Date(date.getTime()+9*60*60*1000).toISOString().slice(0,16):'';
}
