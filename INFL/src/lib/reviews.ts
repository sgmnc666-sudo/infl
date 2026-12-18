import 'server-only';
import {database} from './data';
import {PLACE_CHANNEL,type placeFeedbackInput} from './place-validation';
import type {reviewInput} from './review-validation';
import {referralAtApproval,type ReferralAtApproval} from './referrals';
import {REFERRAL_REWARD} from './point-validation';
import {REVISION_GRACE_DAYS} from './review-validation';

export type ReviewRow={
  application_id:string;revision:number;campaign_id:string;nickname:string;title:string|null;channel:string;post_url:string|null;feedback_note:string|null;place_nickname:string|null;state:string;
  submitted_at:string;decided_at:string|null;decision_note:string|null;legacy:boolean;has_image:boolean;
  duplicate_post:boolean;duplicate_image:boolean;mission_confirmed:boolean;disclosure_confirmed:boolean;public_confirmed:boolean;
};
type Image={type:string;base64:string;sha256:string};
export async function submitReview(id:string,subject:string,revision:number,channel:string,post:NonNullable<ReturnType<typeof reviewInput>|ReturnType<typeof placeFeedbackInput>>,image:Image|null){
  const db=database();if(!db)return false;
  const place=channel===PLACE_CHANNEL,feedback='feedback' in post?post.feedback:null;
  if(place?(!feedback||!image||post.url!==null):feedback!==null)return false;
  const rows=await db`WITH changed AS (
    UPDATE infl_applications a SET review_url=${post.url},review_note=NULL,status='submitted',
      review_revision=a.review_revision+1,review_resubmit_due_at=NULL
    WHERE a.id=${id} AND a.subject=${subject} AND a.review_revision=${revision} AND a.status IN ('visited','revision')
      AND (${!place}::boolean OR (a.place_nickname IS NOT NULL AND EXISTS(SELECT 1 FROM infl_campaign_details p WHERE p.campaign_id=a.campaign_id AND p.channel='플레이스')))
      AND (a.status<>'revision' OR a.review_resubmit_due_at IS NULL OR a.review_resubmit_due_at>=now())
      AND NOT EXISTS(SELECT 1 FROM infl_campaign_details d WHERE d.campaign_id=a.campaign_id AND
        (d.review_status<>'approved' OR d.channel<>${channel} OR (a.status='visited' AND d.review_due_at<now())))
    RETURNING a.id,a.review_revision
  ) INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,post_key,image_type,image_base64,image_sha256,
    mission_confirmed,disclosure_confirmed,public_confirmed,feedback_note,state)
    SELECT id,review_revision,${subject},${channel},${post.url},${post.key},${image?.type??null},${image?.base64??null},${image?.sha256??null},
      true,${!place},${!place},${feedback},'pending' FROM changed RETURNING application_id`;
  return rows.length===1;
}
export async function decideReview(id:string,revision:number,actor:string,admin:boolean,approved:boolean,note:string,acknowledged:boolean){
  const db=database();if(!db)return false;
  let referral:ReferralAtApproval={referrer:null,eligible:false};
  if(approved){
    const target=await db`SELECT a.subject FROM infl_applications a WHERE a.id=${id} AND a.review_revision=${revision} AND a.status='submitted'
      AND (${admin} OR EXISTS(SELECT 1 FROM infl_operators o WHERE o.subject=${actor} AND o.campaign_id=a.campaign_id))`;
    if(!target[0])return false;
    // If member storage is unavailable, do not approve without recording the reward milestone.
    referral=await referralAtApproval(String(target[0].subject));
  }
  // Match the current submitted version and check duplicate evidence at decision time.
  // Business operators can request a revision, but duplicate approvals need an admin.
  const rows=await db`WITH eligible AS (
    SELECT r.application_id,r.revision,
       (EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id
          AND ((r.post_key IS NOT NULL AND x.post_key=r.post_key) OR (r.image_sha256 IS NOT NULL AND x.image_sha256=r.image_sha256)))) AS duplicate
    FROM infl_review_submissions r WHERE r.application_id=${id} AND r.revision=${revision} AND r.state='pending'
  ), changed AS (
    UPDATE infl_applications a SET status=${approved?'complete':'revision'},review_note=${approved?null:note},
      review_resubmit_due_at=CASE WHEN ${approved} THEN NULL ELSE now()+(${REVISION_GRACE_DAYS}::integer * interval '1 day') END
    FROM eligible e WHERE a.id=e.application_id AND a.review_revision=e.revision AND a.status='submitted'
      AND (${admin} OR EXISTS(SELECT 1 FROM infl_operators o WHERE o.subject=${actor} AND o.campaign_id=a.campaign_id))
      AND (NOT ${approved} OR NOT e.duplicate OR (${admin} AND ${acknowledged}))
    RETURNING a.id,a.review_revision,a.subject
  ), decision AS (UPDATE infl_review_submissions r SET state=${approved?'approved':'revision'},decided_by=${actor},decided_at=now(),
    decision_note=${approved?null:note},duplicate_ack=(${admin} AND ${approved} AND ${acknowledged})
    FROM changed c WHERE r.application_id=c.id AND r.revision=c.review_revision AND r.state='pending'
    RETURNING r.application_id,c.subject
  ), first_approval AS (
    INSERT INTO infl_first_review_approval(invitee_subject,application_id,referrer_subject,eligible)
    SELECT subject,application_id,${referral.referrer},${referral.eligible} FROM decision
    WHERE ${approved} ON CONFLICT(invitee_subject) DO NOTHING RETURNING invitee_subject,application_id,referrer_subject,eligible
  ), reward AS (
    INSERT INTO infl_point_ledger(owner_subject,kind,amount,event_key,invitee_subject,application_id,reason,actor_subject)
    SELECT referrer_subject,'referral_reward',${REFERRAL_REWARD},'referral:'||invitee_subject,invitee_subject,application_id,'추천 회원 최초 후기 승인',${actor}
    FROM first_approval WHERE eligible AND referrer_subject IS NOT NULL ON CONFLICT DO NOTHING RETURNING id
  ) SELECT application_id,(SELECT count(*) FROM reward) AS reward_count FROM decision`;
  return rows.length===1;
}
export async function reviewQueue(page:number,channel:string){
  const db=database();if(!db)return null;
  return await db`SELECT r.application_id,r.revision,a.campaign_id,a.nickname,d.title,r.channel,r.post_url,r.feedback_note,a.place_nickname,r.state,r.submitted_at,r.decided_at,r.decision_note,r.legacy,
    r.image_sha256 IS NOT NULL AS has_image,r.mission_confirmed,r.disclosure_confirmed,r.public_confirmed,
    EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id AND x.post_key=r.post_key) AS duplicate_post,
    EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id AND x.image_sha256=r.image_sha256) AS duplicate_image
    FROM infl_review_submissions r JOIN infl_applications a ON a.id=r.application_id AND a.review_revision=r.revision
    LEFT JOIN infl_campaign_details d ON d.campaign_id=a.campaign_id
    WHERE a.status='submitted' AND r.state='pending' AND (${channel}='all' OR r.channel=${channel})
    ORDER BY r.submitted_at,r.application_id LIMIT 31 OFFSET ${(page-1)*30}` as ReviewRow[];
}
