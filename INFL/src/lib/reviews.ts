import 'server-only';
import {database} from './data';
import type {reviewInput} from './review-validation';
import {REVISION_GRACE_DAYS} from './review-validation';

export type ReviewRow={
  application_id:string;revision:number;campaign_id:string;nickname:string;title:string|null;channel:string;post_url:string;state:string;
  submitted_at:string;decided_at:string|null;decision_note:string|null;legacy:boolean;has_image:boolean;
  duplicate_post:boolean;duplicate_image:boolean;mission_confirmed:boolean;disclosure_confirmed:boolean;public_confirmed:boolean;
};
type Image={type:string;base64:string;sha256:string};
export async function submitReview(id:string,subject:string,revision:number,channel:string,post:NonNullable<ReturnType<typeof reviewInput>>,image:Image|null){
  const db=database();if(!db)return false;
  const rows=await db`WITH changed AS (
    UPDATE infl_applications a SET review_url=${post.url},review_note=NULL,status='submitted',
      review_revision=a.review_revision+1,review_resubmit_due_at=NULL
    WHERE a.id=${id} AND a.subject=${subject} AND a.review_revision=${revision} AND a.status IN ('visited','revision')
      AND (a.status<>'revision' OR a.review_resubmit_due_at IS NULL OR a.review_resubmit_due_at>=now())
      AND NOT EXISTS(SELECT 1 FROM infl_campaign_details d WHERE d.campaign_id=a.campaign_id AND
        (d.review_status<>'approved' OR d.channel<>${channel} OR (a.status='visited' AND d.review_due_at<now())))
    RETURNING a.id,a.review_revision
  ) INSERT INTO infl_review_submissions(application_id,revision,submitted_by,channel,post_url,post_key,image_type,image_base64,image_sha256,
    mission_confirmed,disclosure_confirmed,public_confirmed,state)
    SELECT id,review_revision,${subject},${channel},${post.url},${post.key},${image?.type??null},${image?.base64??null},${image?.sha256??null},
      true,true,true,'pending' FROM changed RETURNING application_id`;
  return rows.length===1;
}
export async function decideReview(id:string,revision:number,actor:string,admin:boolean,approved:boolean,note:string,acknowledged:boolean){
  const db=database();if(!db)return false;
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
    RETURNING a.id,a.review_revision
  ) UPDATE infl_review_submissions r SET state=${approved?'approved':'revision'},decided_by=${actor},decided_at=now(),
    decision_note=${approved?null:note},duplicate_ack=(${admin} AND ${approved} AND ${acknowledged})
    FROM changed c WHERE r.application_id=c.id AND r.revision=c.review_revision AND r.state='pending'
    RETURNING r.application_id`;
  return rows.length===1;
}
export async function reviewQueue(page:number,channel:string){
  const db=database();if(!db)return null;
  return await db`SELECT r.application_id,r.revision,a.campaign_id,a.nickname,d.title,r.channel,r.post_url,r.state,r.submitted_at,r.decided_at,r.decision_note,r.legacy,
    r.image_sha256 IS NOT NULL AS has_image,r.mission_confirmed,r.disclosure_confirmed,r.public_confirmed,
    EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id AND x.post_key=r.post_key) AS duplicate_post,
    EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id AND x.image_sha256=r.image_sha256) AS duplicate_image
    FROM infl_review_submissions r JOIN infl_applications a ON a.id=r.application_id AND a.review_revision=r.revision
    LEFT JOIN infl_campaign_details d ON d.campaign_id=a.campaign_id
    WHERE a.status='submitted' AND r.state='pending' AND (${channel}='all' OR r.channel=${channel})
    ORDER BY r.submitted_at,r.application_id LIMIT 31 OFFSET ${(page-1)*30}` as ReviewRow[];
}
