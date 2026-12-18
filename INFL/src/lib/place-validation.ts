export const PLACE_CHANNEL='플레이스';
export const PLACE_MISSION='실제 방문 후 본인 영수증과 비공개 체험 의견을 INFL에 제출하세요. 공개 리뷰 작성이나 별점은 참여 조건이 아닙니다.';
function safeURL(input:unknown){
  if(typeof input!=='string'||input.length>2048)return null;
  try{const url=new URL(input.trim());return url.protocol==='https:'&&!url.port&&!url.username&&!url.password?url:null;}catch{return null;}
}
// Resolve only explicit numeric place IDs; never fetch short links or follow redirects.
export function placeURL(input:unknown){
  const url=safeURL(input);if(!url)return null;
  const match=url.hostname==='map.naver.com'?/^\/p\/entry\/place\/(\d{1,20})\/?$/.exec(url.pathname):
    ['m.place.naver.com','pcmap.place.naver.com','place.naver.com'].includes(url.hostname)?/^\/(?:restaurant|place|cafe|hairshop|hospital|accommodation|hotel|beauty|nailshop|pet|fitness|pension)\/(\d{1,20})(?:\/[a-z]+)?\/?$/.exec(url.pathname):null;
  return match&&!/^0+$/.test(match[1])?'https://map.naver.com/p/entry/place/'+match[1]:null;
}
export function placeProfileURL(input:unknown){
  const url=safeURL(input);if(!url)return null;
  if(!['m.place.naver.com','pcmap.place.naver.com','place.naver.com','myplace.naver.com'].includes(url.hostname)||!/^\/my\/[A-Za-z0-9_-]{1,150}(?:\/review)?\/?$/.test(url.pathname))return null;
  return url.origin+url.pathname;
}
export function placeProfileInput(form:FormData){
  const raw=form.get('place_nickname'),link=form.get('place_profile_url');
  const nickname=typeof raw==='string'?raw.trim():'';
  if((link!==null&&typeof link!=='string')||!/^[가-힣A-Za-z0-9]{1,20}$/.test(nickname)||form.get('place_consent')!=='on')return null;
  const profileURL=typeof link==='string'&&link.trim()?placeProfileURL(link):'';
  return profileURL===null?null:{nickname,profileURL};
}
export function placeFeedbackInput(form:FormData){
  const raw=form.get('feedback'),feedback=typeof raw==='string'?raw.trim():'';
  if(feedback.length<20||feedback.length>500||form.get('receipt_confirm')!=='on'||form.get('private_feedback_confirm')!=='on')return null;
  return {url:null,key:null,feedback};
}
