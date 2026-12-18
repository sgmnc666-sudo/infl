import 'server-only';
import {randomBytes} from 'node:crypto';
import {directory} from './member-directory';

export async function creatorReferral(subject:string){
  // Legacy active creators get a code on first visit, never retroactive attribution.
  const code=randomBytes(8).toString('hex').toUpperCase();
  await directory().prepare("UPDATE infl_member_profiles SET referral_code=? WHERE subject=? AND role='creator' AND status='active' AND referral_code IS NULL").bind(code,subject).run();
  const row=(await directory().prepare(`SELECT p.referral_code AS code,
    (SELECT count(*) FROM infl_member_profiles i WHERE i.referred_by=p.subject) AS invites,
    p.referred_by IS NOT NULL AS joined_by_referral
    FROM infl_member_profiles p WHERE p.subject=? AND p.role='creator' AND p.status='active'`)
    .bind(subject).all<{code:string;invites:number;joined_by_referral:number}>()).results[0];
  return row??null;
}
export type ReferralAtApproval={referrer:string|null;eligible:boolean};
export async function referralAtApproval(subject:string):Promise<ReferralAtApproval>{
  const row=(await directory().prepare(`SELECT p.referred_by AS referrer,
    CASE WHEN p.role='creator' AND p.status='active' AND r.role='creator' AND r.status='active'
      AND p.subject<>r.subject AND p.phone<>r.phone AND lower(p.email)<>lower(r.email)
      THEN 1 ELSE 0 END AS eligible
    FROM infl_member_profiles p LEFT JOIN infl_member_profiles r ON r.subject=p.referred_by WHERE p.subject=?`)
    .bind(subject).all<{referrer:string|null;eligible:number}>()).results[0];
  return {referrer:row?.referrer??null,eligible:row?.eligible===1};
}
