import 'server-only';
import {notFound} from 'next/navigation';
import {database,requireMember} from './data';
import {directory,isMemberAdmin} from './member-directory';
import {aggregate,memberKeys,campaignKeys,applicationKeys,reviewKeys,pointKeys,withdrawalKeys} from './dashboard-metrics';

// All entry points require administrator identity before any cross-account data access.
export async function requireDashboardAdmin(path:string){
  const user=await requireMember(path);
  if(!isMemberAdmin(user.id))notFound();
  return user;
}
async function section<K extends string>(load:()=>Promise<Record<string,unknown>[]>,keys:readonly K[]){
  try{return aggregate((await load())[0],keys);}catch{return null;}
}
export async function dashboardData(){
  await requireDashboardAdmin('/manage');
  let db:ReturnType<typeof database>=null;
  try{db=database();}catch{/* D1 metrics remain available even if PostgreSQL configuration is invalid. */}
  const [members,campaigns,applications,reviews,points,withdrawals]=await Promise.all([
    section(async()=> (await directory().prepare(`SELECT count(*) AS total,
      count(CASE WHEN m.joined_at>=datetime('now','-7 days') THEN 1 END) AS new_week,
      count(CASE WHEN p.role='creator' THEN 1 END) AS creators,
      count(CASE WHEN p.role='business' THEN 1 END) AS businesses,
      count(CASE WHEN p.role='business' AND p.status='pending' THEN 1 END) AS business_pending,
      count(CASE WHEN p.role='business' AND p.status='approved' THEN 1 END) AS business_approved,
      count(CASE WHEN p.subject IS NULL THEN 1 END) AS unregistered
      FROM infl_members m LEFT JOIN infl_member_profiles p ON p.subject=m.subject`).all<Record<string,unknown>>()).results,memberKeys),
    section(async()=>db?await db`SELECT count(*)::text AS total,
      count(*) FILTER(WHERE c.closes_at>now() AND c.selection_finalized_at IS NULL AND
      (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now())))::text AS open,
      count(*) FILTER(WHERE d.review_status='pending')::text AS pending,
      count(*) FILTER(WHERE d.review_status='approved')::text AS approved,
      count(*) FILTER(WHERE d.review_status='rejected')::text AS rejected,
      count(*) FILTER(WHERE d.campaign_id IS NULL)::text AS legacy
      FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id`:[],campaignKeys),
    section(async()=>db?await db`SELECT count(*)::text AS total,
      count(*) FILTER(WHERE created_at>=now()-interval '7 days')::text AS new_week,
      count(*) FILTER(WHERE status='pending')::text AS pending,
      count(*) FILTER(WHERE status='selected')::text AS selected,
      count(*) FILTER(WHERE status='requested')::text AS requested,
      count(*) FILTER(WHERE status='confirmed')::text AS confirmed,
      count(*) FILTER(WHERE status='visited')::text AS visited,
      count(*) FILTER(WHERE status='submitted')::text AS submitted,
      count(*) FILTER(WHERE status='revision')::text AS revision,
      count(*) FILTER(WHERE status='complete')::text AS complete,
      count(*) FILTER(WHERE status='not_selected')::text AS not_selected,
      count(*) FILTER(WHERE status='cancelled')::text AS cancelled FROM infl_applications`:[],applicationKeys),
    section(async()=>db?await db`SELECT count(*)::text AS pending,
      count(*) FILTER(WHERE EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>r.application_id
        AND ((r.post_key IS NOT NULL AND x.post_key=r.post_key) OR (r.image_sha256 IS NOT NULL AND x.image_sha256=r.image_sha256))))::text AS duplicate,
      count(*) FILTER(WHERE r.legacy)::text AS legacy
      FROM infl_review_submissions r JOIN infl_applications a ON a.id=r.application_id AND a.review_revision=r.revision
      WHERE a.status='submitted' AND r.state='pending'`:[],reviewKeys),
    section(async()=>db?await db`SELECT
      COALESCE(sum(amount) FILTER(WHERE kind='referral_reward'),0)::text AS reward,
      COALESCE(-sum(amount) FILTER(WHERE kind='referral_reversal'),0)::text AS reversal,
      (SELECT COALESCE(sum(balance),0)::text FROM infl_point_wallets) AS net_balance,
      (SELECT COALESCE(sum(balance) FILTER(WHERE balance>0),0)::text FROM infl_point_wallets) AS positive_balance,
      (SELECT COALESCE(-sum(balance) FILTER(WHERE balance<0),0)::text FROM infl_point_wallets) AS negative_balance
      FROM infl_point_ledger`:[],pointKeys),
    section(async()=>db?await db`SELECT count(*) FILTER(WHERE status='pending')::text AS pending,
      count(*) FILTER(WHERE status='approved')::text AS approved,
      COALESCE(sum(amount) FILTER(WHERE status='pending'),0)::text AS pending_points,
      COALESCE(sum(amount) FILTER(WHERE status='approved'),0)::text AS approved_points,
      count(*) FILTER(WHERE status='paid')::text AS paid,
      COALESCE(sum(paid_amount_krw) FILTER(WHERE status='paid'),0)::text AS paid_krw,
      count(*) FILTER(WHERE status='rejected')::text AS rejected FROM infl_withdrawals`:[],withdrawalKeys)
  ]);
  return {members,campaigns,applications,reviews,points,withdrawals};
}
export type DashboardData=Awaited<ReturnType<typeof dashboardData>>;
export type AdminApplication={id:string;campaign_id:string;title:string|null;nickname:string;status:string;created_at:string;visit_at:string|null};
export type AdminCampaign={id:string;title:string|null;channel:string|null;review_status:string|null;open:boolean;closes_at:string;capacity:number;applicants:string;selection_finalized_at:string|null};
export async function adminApplications(status:string,page:number,campaign:string){
  await requireDashboardAdmin('/manage/applications');
  try{const db=database();if(!db)return null;return await db`SELECT a.id,a.campaign_id,d.title,a.nickname,a.status,a.created_at,a.visit_at
    FROM infl_applications a LEFT JOIN infl_campaign_details d ON d.campaign_id=a.campaign_id
    WHERE (${status}='all' OR a.status=${status}) AND (${campaign}='' OR a.campaign_id=${campaign})
    ORDER BY a.created_at DESC,a.id LIMIT 31 OFFSET ${(page-1)*30}` as AdminApplication[];}catch{return null;}
}
export async function adminCampaigns(status:string,page:number){
  await requireDashboardAdmin('/manage/inventory');
  try{const db=database();if(!db)return null;return await db`WITH records AS (SELECT c.id,d.title,d.channel,d.review_status,c.closes_at,c.capacity,c.selection_finalized_at,
    (c.closes_at>now() AND c.selection_finalized_at IS NULL AND (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now()))) AS open
    FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id)
    SELECT r.*,(SELECT count(*)::text FROM infl_applications a WHERE a.campaign_id=r.id) AS applicants FROM records r
    WHERE ${status}='all' OR (${status}='open' AND r.open) OR (${status}='legacy' AND r.review_status IS NULL) OR r.review_status=${status}
    ORDER BY r.closes_at DESC,r.id LIMIT 31 OFFSET ${(page-1)*30}` as AdminCampaign[];}catch{return null;}
}
