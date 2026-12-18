import 'server-only';
import {database} from './data';
import {campaigns,type Campaign} from './campaigns';
import type {campaignInput} from './campaign-editor-validation';

export type CampaignDraft=NonNullable<ReturnType<typeof campaignInput>>;
export type CampaignRow = {
  id:string;capacity:number;closes_at:string;owner_subject:string|null;review_status:string|null;revision:number|null;
  title:string|null;area:string;region:string;address:string;hours:string;category:string;channel:string;
  benefit:string;description:string;mission:string;starts_at:string;selection_at:string;
  visit_starts_at:string;visit_ends_at:string;review_due_at:string;review_reason:string;
  open:boolean;applicants:number;place_url:string|null;
};
function iso(value:string|Date|null|undefined) {return value?new Date(value).toISOString():undefined;}
export function displayCampaign(row:CampaignRow):Campaign|null {
  if(!row.review_status) {
    const legacy=campaigns.find(c=>c.id===row.id);
    return legacy?{...legacy,capacity:Number(row.capacity),closesAt:iso(row.closes_at),applicants:Number(row.applicants??0)}:null;
  }
  if(!row.title) return null;
  return {id:row.id,title:row.title,area:row.area,region:row.region,address:row.address,hours:row.hours,
    category:row.category,channel:row.channel,benefit:row.benefit,copy:row.description,mission:row.mission,placeURL:row.place_url??undefined,
    capacity:Number(row.capacity),image:'/api/campaign-image/'+encodeURIComponent(row.id),startsAt:iso(row.starts_at),
    closesAt:iso(row.closes_at),selectionAt:iso(row.selection_at),visitStartsAt:iso(row.visit_starts_at),
    visitEndsAt:iso(row.visit_ends_at),reviewDueAt:iso(row.review_due_at),applicants:Number(row.applicants??0)};
}
export async function publicCatalog() {
  const db=database(); if(!db) return null;
  try {
    const rows=await db`SELECT c.id,c.capacity,c.closes_at,d.review_status,d.title,d.area,d.region,d.address,d.hours,
      d.category,d.channel,d.place_url,d.benefit,d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at,
      (SELECT count(*)::integer FROM infl_applications a WHERE a.campaign_id=c.id) AS applicants
      FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
      WHERE c.closes_at>now() AND c.selection_finalized_at IS NULL AND (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now()))
      ORDER BY c.closes_at,c.id LIMIT 300` as CampaignRow[];
    return rows.map(displayCampaign).filter((c):c is Campaign=>!!c);
  } catch {return null;}
}
export async function publicCampaign(id:string) {
  const db=database(); if(!db) return null;
  const rows=await db`SELECT c.id,c.capacity,c.closes_at,d.review_status,d.title,d.area,d.region,d.address,d.hours,
    d.category,d.channel,d.place_url,d.benefit,d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at,
    (c.closes_at>now() AND c.selection_finalized_at IS NULL AND (d.campaign_id IS NULL OR d.starts_at<=now())) AS open
    FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    WHERE c.id=${id} AND (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now()))` as CampaignRow[];
  const row=rows[0]; if(!row) return null;
  const campaign=displayCampaign(row);
  return campaign?{campaign,open:row.open}:null;
}
export async function ownerCampaigns(owner:string) {
  const db=database(); if(!db) return null;
  return await db`SELECT c.id,c.capacity,c.closes_at,d.owner_subject,d.review_status,d.revision,d.title,d.area,d.region,d.address,d.hours,d.category,
    d.channel,d.place_url,d.benefit,d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at,d.review_reason,
    (SELECT count(*)::integer FROM infl_applications a WHERE a.campaign_id=c.id) AS applicants
    FROM infl_campaign_details d JOIN infl_campaigns c ON c.id=d.campaign_id
    WHERE d.owner_subject=${owner} ORDER BY d.updated_at DESC LIMIT 200` as CampaignRow[];
}
export async function pendingCampaigns(page:number) {
  const db=database(); if(!db) return null;
  return await db`SELECT c.id,c.capacity,c.closes_at,d.owner_subject,d.review_status,d.revision,d.title,d.area,d.region,d.address,d.hours,d.category,
    d.channel,d.place_url,d.benefit,d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at,d.review_reason
    FROM infl_campaign_details d JOIN infl_campaigns c ON c.id=d.campaign_id
    WHERE d.review_status='pending' ORDER BY d.created_at,c.id LIMIT 31 OFFSET ${(page-1)*30}` as CampaignRow[];
}
export async function createCampaign(id:string,owner:string,x:CampaignDraft,imageType:string,imageBase64:string) {
  const db=database(); if(!db) return false;
  const rows=await db`WITH base AS (
    INSERT INTO infl_campaigns(id,capacity,closes_at) VALUES(${id},${x.capacity},${x.closes}) RETURNING id
  ), details AS (
    INSERT INTO infl_campaign_details(campaign_id,owner_subject,title,area,region,address,hours,category,channel,place_url,benefit,description,mission,
      image_type,image_base64,starts_at,selection_at,visit_starts_at,visit_ends_at,review_due_at)
    SELECT id,${owner},${x.title},${x.area},${x.region},${x.address},${x.hours},${x.category},${x.channel},${x.placeURL??null},${x.benefit},
      ${x.description},${x.mission},${imageType},${imageBase64},${x.starts},${x.selection},${x.visitStarts},${x.visitEnds},${x.reviewDue}
    FROM base RETURNING campaign_id
  ) INSERT INTO infl_operators(subject,campaign_id) SELECT ${owner},campaign_id FROM details RETURNING campaign_id`;
  return rows.length===1;
}
export async function editCampaign(id:string,owner:string,revision:number,x:CampaignDraft,imageType:string|null,imageBase64:string|null) {
  const db=database(); if(!db) return false;
  const rows=await db`WITH changed AS (
    UPDATE infl_campaign_details SET title=${x.title},area=${x.area},region=${x.region},address=${x.address},hours=${x.hours},
      category=${x.category},channel=${x.channel},place_url=${x.placeURL??null},benefit=${x.benefit},description=${x.description},mission=${x.mission},
      image_type=COALESCE(${imageType},image_type),image_base64=COALESCE(${imageBase64},image_base64),starts_at=${x.starts},
      selection_at=${x.selection},visit_starts_at=${x.visitStarts},visit_ends_at=${x.visitEnds},review_due_at=${x.reviewDue},
      review_status='pending',review_reason='',reviewed_by=NULL,reviewed_at=NULL,revision=revision+1,updated_at=now()
    WHERE campaign_id=${id} AND owner_subject=${owner} AND revision=${revision} AND review_status IN ('pending','rejected')
      AND NOT EXISTS(SELECT 1 FROM infl_applications a WHERE a.campaign_id=${id}) RETURNING campaign_id
  ) UPDATE infl_campaigns SET capacity=${x.capacity},closes_at=${x.closes} WHERE id IN (SELECT campaign_id FROM changed) RETURNING id`;
  return rows.length===1;
}
export async function decideCampaign(id:string,revision:number,admin:string,approved:boolean,reason:string,placePolicy=false) {
  const db=database(); if(!db) return false;
  const rows=await db`UPDATE infl_campaign_details d SET review_status=${approved?'approved':'rejected'},
    review_reason=${approved?'':reason},reviewed_by=${admin},reviewed_at=now(),revision=revision+1,updated_at=now()
    FROM infl_campaigns c WHERE c.id=d.campaign_id AND d.campaign_id=${id} AND d.revision=${revision}
    AND d.review_status='pending' AND (${!approved} OR d.channel<>'플레이스' OR ${placePolicy}::boolean) AND (${!approved} OR (d.starts_at>now() AND d.starts_at<c.closes_at AND c.closes_at<=d.selection_at))
    RETURNING d.campaign_id`;
  return rows.length===1;
}
