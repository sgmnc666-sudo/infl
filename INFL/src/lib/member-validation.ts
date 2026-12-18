import { allowedChannel } from './channel-validation.ts';

export const MAX_CERTIFICATE_BYTES = 768 * 1024;
export const categories = ['맛집','카페·디저트','술집·바','뷰티','라이프'] as const;
export type MemberRole = 'creator' | 'business';
export type ProfileStatus = 'active' | 'pending' | 'approved' | 'rejected';
export function validBusinessNumber(input: unknown) {
  if (typeof input !== 'string' || !/^[\d\s-]+$/.test(input)) return null;
  const n = input.replace(/[\s-]/g,'');
  if (!/^\d{10}$/.test(n) || /^0+$/.test(n)) return null;
  const digits = [...n].map(Number), weights = [1,3,7,1,3,7,1,3,5];
  const sum = weights.reduce((total,w,i)=>total+w*digits[i],0)+Math.floor(digits[8]*5/10);
  return (10-sum%10)%10===digits[9] ? n : null;
}
export function certificateType(bytes: Uint8Array): 'image/png'|'image/jpeg'|null {
  if (bytes.length<12 || bytes.length>MAX_CERTIFICATE_BYTES) return null;
  if ([137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v) &&
      bytes[12]===73 && bytes[13]===72 && bytes[14]===68 && bytes[15]===82) return 'image/png';
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255 &&
      bytes[bytes.length-2]===255 && bytes[bytes.length-1]===217) return 'image/jpeg';
  return null;
}
export function creatorInput(form: FormData) {
  const value = (key:string) => {const v=form.get(key);return typeof v==='string'?v.trim():'';};
  const name=value('name'), phone=value('phone').replace(/[-\s]/g,''), email=value('email'),
    region=value('region'), category=value('category'), ig=value('instagram'), nb=value('blog');
  const instagram=ig?allowedChannel(ig,'인스타그램'):null;
  const blog=nb?allowedChannel(nb,'블로그'):null;
  if (!name || name.length>100 || !/^01[016789]\d{7,8}$/.test(phone) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 ||
    !region || region.length>100 || !categories.some(c=>c===category) ||
    (ig&&!instagram) || (nb&&!blog) || (!instagram&&!blog) || form.get('consent')!=='on') return null;
  return {name,phone,email,region,category,instagram:instagram??'',blog:blog??''};
}
export function canCreate(profile: {role:MemberRole;status:ProfileStatus}|null) {
  return profile?.role==='creator' && profile.status==='active';
}
export function canOperate(profile: {role:MemberRole;status:ProfileStatus}|null, admin: boolean) {
  return admin || (profile?.role==='business' && profile.status==='approved');
}
