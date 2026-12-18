import 'server-only';
import {database} from './data';
export type LedgerEntry={id:string;kind:string;amount:number;reason:string;created_at:string;balance:string};
export type RewardEntry={id:string;owner_subject:string;invitee_subject:string;amount:number;reason:string;created_at:string;reversed:boolean};

export async function pointSummary(subject:string){
  const db=database();if(!db)return null;
  const rows=await db`SELECT COALESCE(sum(amount),0)::text AS balance,
    COALESCE(sum(amount) FILTER(WHERE kind='referral_reward'),0)::text AS earned,
    (0-COALESCE(sum(amount) FILTER(WHERE kind='referral_reversal'),0))::text AS reversed,
    (SELECT count(*)::integer FROM infl_first_review_approval WHERE referrer_subject=${subject}) AS milestones,
    (SELECT COALESCE(sum(amount),0)::text FROM infl_withdrawals WHERE owner_subject=${subject} AND status IN ('pending','approved')) AS pending_withdrawal
    FROM infl_point_ledger WHERE owner_subject=${subject}`;
  return rows[0] as {balance:string;earned:string;reversed:string;milestones:number;pending_withdrawal:string};
}
export async function pointHistory(subject:string,days:number,page:number){
  const db=database();if(!db)return null;
  return await db`WITH history AS (
    SELECT id,kind,amount,reason,created_at,sum(amount) OVER(ORDER BY id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)::text AS balance
    FROM infl_point_ledger WHERE owner_subject=${subject}
  ) SELECT id::text,kind,amount,reason,created_at,balance FROM history
    WHERE ${days}=0 OR created_at>=now()-(${days}::integer*interval '1 day')
    ORDER BY history.id DESC LIMIT 31 OFFSET ${(page-1)*30}` as LedgerEntry[];
}
export async function rewardsForAdmin(page:number,query:string){
  const db=database();if(!db)return null;
  return await db`SELECT r.id::text,r.owner_subject,r.invitee_subject,r.amount,r.reason,r.created_at,
    EXISTS(SELECT 1 FROM infl_point_ledger x WHERE x.related_entry=r.id AND x.kind='referral_reversal') AS reversed
    FROM infl_point_ledger r WHERE r.kind='referral_reward' AND
      (${query}='' OR r.owner_subject=${query} OR r.invitee_subject=${query})
    ORDER BY r.id DESC LIMIT 31 OFFSET ${(page-1)*30}` as RewardEntry[];
}
export async function reverseReward(id:string,actor:string,reason:string){
  const db=database();if(!db)return false;
  const rows=await db`INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,related_entry,reason,actor_subject)
    SELECT owner_subject,'referral_reversal',-amount,'reverse:'||id::text,invitee_subject,application_id,id,${reason},${actor}
    FROM infl_point_ledger WHERE id=${id}::bigint AND kind='referral_reward'
      AND NOT EXISTS(SELECT 1 FROM infl_point_ledger x WHERE x.related_entry=${id}::bigint AND x.kind='referral_reversal')
    ON CONFLICT DO NOTHING RETURNING id`;
  return rows.length===1;
}
