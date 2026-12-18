import 'server-only';
import {randomBytes} from 'node:crypto';
import { directory } from './member-directory';
import type { MemberRole, ProfileStatus, creatorInput } from './member-validation';

export type Profile = {
  subject:string; role:MemberRole; status:ProfileStatus; name:string;
  instagram:string; blog:string; business_number:string|null; rejection_reason:string;
  revision:number; updated_at:string;
};
const summary = 'subject,role,status,name,instagram,blog,business_number,rejection_reason,revision,updated_at';
export async function getProfile(subject:string):Promise<Profile|null> {
  const result=await directory().prepare('SELECT '+summary+' FROM infl_member_profiles WHERE subject=?')
    .bind(subject).all<Profile>();
  return result.results[0]??null;
}
export async function creatorDetails(subject:string):Promise<NonNullable<ReturnType<typeof creatorInput>>|null> {
  const result=await directory().prepare("SELECT name,phone,email,region,category,instagram,blog FROM infl_member_profiles WHERE subject=? AND role='creator' AND status='active'")
    .bind(subject).all<NonNullable<ReturnType<typeof creatorInput>>>();
  return result.results[0]??null;
}
export async function registerCreator(subject:string, data:NonNullable<ReturnType<typeof creatorInput>>, referral:string='') {
  const code=randomBytes(8).toString('hex').toUpperCase();
  const result=await directory().prepare(`INSERT INTO infl_member_profiles
    (subject,role,status,name,phone,email,region,category,instagram,blog,referral_code,referred_by)
    SELECT q.who,'creator','active',?,q.phone,q.email,?,?,?,?,?,r.subject
    FROM (SELECT ? AS who,? AS phone,? AS email,? AS code) q
    LEFT JOIN infl_member_profiles r ON r.referral_code=q.code AND r.role='creator' AND r.status='active'
      AND r.subject<>q.who AND r.phone<>q.phone AND lower(r.email)<>lower(q.email)
    WHERE q.code='' OR r.subject IS NOT NULL
    ON CONFLICT(subject) DO UPDATE SET
      name=excluded.name,phone=excluded.phone,email=excluded.email,region=excluded.region,
      category=excluded.category,instagram=excluded.instagram,blog=excluded.blog,
      referral_code=COALESCE(infl_member_profiles.referral_code,excluded.referral_code),
      revision=infl_member_profiles.revision+1,updated_at=CURRENT_TIMESTAMP
    WHERE infl_member_profiles.role='creator' AND infl_member_profiles.status='active'`)
    .bind(data.name,data.region,data.category,data.instagram,data.blog,code,subject,data.phone,data.email,referral).run();
  return result.meta.changes===1;
}
export async function submitBusiness(subject:string,name:string,number:string,type:string,certificate:string) {
  const result=await directory().prepare(`INSERT INTO infl_member_profiles
    (subject,role,status,name,business_number,certificate_type,certificate_base64)
    VALUES(?,'business','pending',?,?,?,?)
    ON CONFLICT(subject) DO UPDATE SET name=excluded.name,business_number=excluded.business_number,
      certificate_type=excluded.certificate_type,certificate_base64=excluded.certificate_base64,
      status='pending',rejection_reason='',reviewed_by=NULL,reviewed_at=NULL,
      revision=infl_member_profiles.revision+1,updated_at=CURRENT_TIMESTAMP
    WHERE infl_member_profiles.role='business' AND infl_member_profiles.status='rejected'`)
    .bind(subject,name,number,type,certificate).run();
  return result.meta.changes===1;
}
export async function pendingBusinesses(page:number) {
  const result=await directory().prepare('SELECT '+summary+" FROM infl_member_profiles WHERE role='business' AND status='pending' ORDER BY updated_at,subject LIMIT 31 OFFSET ?")
    .bind((page-1)*30).all<Profile>();
  return result.results;
}
export async function reviewBusiness(subject:string,revision:number,admin:string,approved:boolean,reason:string) {
  const result=await directory().prepare(`UPDATE infl_member_profiles
    SET status=?,rejection_reason=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP,
      certificate_type=NULL,certificate_base64=NULL,
      updated_at=CURRENT_TIMESTAMP,revision=revision+1
    WHERE subject=? AND role='business' AND status='pending' AND revision=?`)
    .bind(approved?'approved':'rejected',approved?'':reason,admin,subject,revision).run();
  return result.meta.changes===1;
}
export async function getCertificate(subject:string,revision:number):Promise<{certificate_type:string;certificate_base64:string}|null> {
  const result=await directory().prepare(`SELECT certificate_type,certificate_base64 FROM infl_member_profiles
    WHERE subject=? AND role='business' AND status='pending' AND revision=?`)
    .bind(subject,revision).all<{certificate_type:string;certificate_base64:string}>();
  return result.results[0]??null;
}
