'use server';

import {redirect} from 'next/navigation';
import {database} from '@/lib/data';
import {requireCreator,requireOperator} from '@/lib/member-access';
import {allowedChannel} from '@/lib/channel-validation';
import {publicCampaign} from '@/lib/campaign-catalog';
import {applicationInput,validVisit} from '@/lib/application-validation';
import {campaignIdPattern} from '@/lib/campaign-editor-validation';

export async function apply(campaignId:string,form:FormData) {
  if(!campaignIdPattern.test(campaignId))redirect('/');
  const path='/apply/'+campaignId;
  const user=await requireCreator(path);
  let published;
  try{published=await publicCampaign(campaignId);}catch{redirect(path+'?message=unavailable');}
  if(!published)redirect('/');
  const campaign=published.campaign;
  const input=applicationInput(form,campaign);
  const registered=campaign.channel==='인스타그램'?user.profile.instagram:user.profile.blog;
  const channel=allowedChannel(registered,campaign.channel);
  if(!input||!channel)redirect(path+'?message=invalid');
  const db=database();if(!db)redirect(path+'?message=unavailable');
  let message='sent';
  try{
    const result=await db`
      WITH preferences AS (SELECT array_remove(ARRAY[${input.visits[0]}::timestamptz,${input.visits[1]??null}::timestamptz,${input.visits[2]??null}::timestamptz],NULL) AS times),
      eligible AS (
        SELECT c.id FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id CROSS JOIN preferences p
        WHERE c.id=${campaignId} AND c.closes_at>now() AND c.selection_finalized_at IS NULL AND
          (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now() AND d.channel=${campaign.channel}))
          AND NOT EXISTS(SELECT 1 FROM unnest(p.times) AS v(t) WHERE v.t<=now() OR
             (d.campaign_id IS NOT NULL AND (v.t<d.visit_starts_at OR v.t>d.visit_ends_at)))
        FOR SHARE OF c
      ), registered AS (
        INSERT INTO infl_applications(campaign_id,subject,nickname,channel_url,motivation,content_plan,visit_preferences,companions)
        SELECT id,${user.id},${input.nickname},${channel},${input.motivation},${input.contentPlan},p.times,${input.companions}
        FROM eligible CROSS JOIN preferences p WHERE true ON CONFLICT DO NOTHING RETURNING id)
      SELECT EXISTS(SELECT 1 FROM eligible) AS eligible,EXISTS(SELECT 1 FROM registered) AS registered`;
    if(!result[0].eligible)message='closed';
    else if(!result[0].registered)message='duplicate';
  }catch{message='unavailable';}
  redirect((message==='sent'||message==='duplicate'?'/activity':path)+'?message='+message);
}
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function memberAction(form:FormData) {
  const user=await requireCreator('/activity');
  const db=database();if(!db)redirect('/activity?message=unavailable');
  const id=String(form.get('id'));
  if(!uuid.test(id))redirect('/activity?message=invalid');
  let message='changed';
  try{
    if(form.get('intent')==='reserve'){
      const visit=validVisit(form.get('visit'),{});
      if(!visit)message='invalid';
      else{
        const result=await db`UPDATE infl_applications a SET visit_at=${visit},status='requested',visit_note=NULL
          WHERE a.id=${id} AND a.subject=${user.id} AND a.status IN ('selected','requested')
          AND ${visit}::timestamptz>now()
          AND NOT EXISTS(SELECT 1 FROM infl_campaign_details d WHERE d.campaign_id=a.campaign_id
            AND (d.review_status<>'approved' OR ${visit}::timestamptz<d.visit_starts_at OR ${visit}::timestamptz>d.visit_ends_at))
          RETURNING a.id`;
        if(result.length)message='updated';
      }
    }else if(form.get('intent')==='cancel'){
      const result=await db`UPDATE infl_applications a SET status='cancelled'
        WHERE a.id=${id} AND a.subject=${user.id} AND a.status IN ('pending','selected','requested','confirmed')
        AND (a.visit_at IS NULL OR a.visit_at>now())
        AND NOT EXISTS(SELECT 1 FROM infl_campaign_details d WHERE d.campaign_id=a.campaign_id AND d.visit_ends_at<=now())
        RETURNING a.id`;
      if(result.length)message='cancelled';
    }else if(form.get('intent')==='review'){
      const rows=await db`SELECT campaign_id FROM infl_applications WHERE id=${id} AND subject=${user.id} AND status IN ('visited','revision')`;
      const campaign=rows[0]?(await publicCampaign(String(rows[0].campaign_id)))?.campaign:undefined;
      const review=allowedChannel(form.get('review'),campaign?.channel??'');
      if(!review)message='invalid';
      else{
        const result=await db`UPDATE infl_applications SET review_url=${review},review_note=NULL,status='submitted'
          WHERE id=${id} AND subject=${user.id} AND campaign_id=${campaign?.id??''} AND status IN ('visited','revision') RETURNING id`;
        if(result.length)message='updated';
      }
    }
  }catch{message='unavailable';}
  redirect('/activity?message='+message);
}
const transitions={approve:['submitted','complete'],revise:['submitted','revision']} as const;

export async function operatorAction(form:FormData){
  const user=await requireOperator('/manage');
  const db=database();if(!db)redirect('/manage?message=unavailable');
  const id=String(form.get('id')),intent=String(form.get('intent'));
  if(intent==='finalize'){
    if(!campaignIdPattern.test(id))redirect('/manage?message=invalid');
    let message='changed';
    try{const rows=await db`SELECT infl_finalize_selection(${user.id},${id}) AS ok`;if(rows[0]?.ok)message='finalized';}
    catch{message='unavailable';}
    redirect('/manage?message='+message);
  }
  if(!uuid.test(id))redirect('/manage?message=invalid');
  let message='changed';
  try{
    if(intent==='select'){
      const row=await db`SELECT infl_select(${user.id},${id}::uuid) AS ok`;
      if(row[0]?.ok)message='updated';
    }else if(['confirm','reschedule','visit'].includes(intent)){
      const raw=form.get('expected_visit'),date=typeof raw==='string'?new Date(raw):null;
      const expected=date&&Number.isFinite(date.getTime())?date.toISOString():null;
      const note=String(form.get('note')??'').trim();
      if(!expected||(intent==='reschedule'&&(!note||note.length>300)))message='invalid';
      else{
        const before=intent==='visit'?'confirmed':'requested';
        const after=intent==='visit'?'visited':intent==='confirm'?'confirmed':'selected';
        const result=await db`UPDATE infl_applications a SET status=${after},
          visit_at=CASE WHEN ${intent}='reschedule' THEN NULL ELSE a.visit_at END,
          visit_note=CASE WHEN ${intent}='reschedule' THEN ${note} ELSE NULL END
          WHERE a.id=${id} AND a.status=${before} AND a.visit_at=${expected}::timestamptz
          AND (${intent}<>'confirm' OR a.visit_at>now())
          AND (${intent}<>'visit' OR a.visit_at<=now())
          AND (${intent}='visit' OR NOT EXISTS(SELECT 1 FROM infl_campaign_details d WHERE d.campaign_id=a.campaign_id
            AND (d.review_status<>'approved' OR d.visit_ends_at<=now() OR (${intent}='confirm' AND (a.visit_at<d.visit_starts_at OR a.visit_at>d.visit_ends_at)))))
          AND EXISTS(SELECT 1 FROM infl_operators o WHERE o.subject=${user.id} AND o.campaign_id=a.campaign_id) RETURNING a.id`;
        if(result.length)message='updated';
      }
    }else if(Object.hasOwn(transitions,intent)){
      const [before,after]=transitions[intent as keyof typeof transitions];
      const note=intent==='revise'?String(form.get('note')??'').trim():'';
      if(intent==='revise'&&(!note||note.length>300))message='invalid';
      else{
        const result=await db`UPDATE infl_applications a SET status=${after},review_note=${note||null}
          WHERE a.id=${id} AND a.status=${before}
          AND EXISTS(SELECT 1 FROM infl_operators o WHERE o.subject=${user.id} AND o.campaign_id=a.campaign_id) RETURNING a.id`;
        if(result.length)message='updated';
      }
    }
  }catch{message='unavailable';}
  redirect('/manage?message='+message);
}
