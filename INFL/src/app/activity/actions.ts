'use server';

import { redirect } from 'next/navigation';
import { database } from '@/lib/data';
import { requireCreator, requireOperator } from '@/lib/member-access';
import { allowedChannel } from '@/lib/channel-validation';
import { publicCampaign } from '@/lib/campaign-catalog';

export async function apply(campaignId: string, form: FormData) {
  const path = '/apply/' + campaignId;
  const user = await requireCreator(path);
  let published;try{published=await publicCampaign(campaignId);}catch{redirect(path+'?message=unavailable');}
  if(!published) redirect('/');
  const campaign=published.campaign;
  const nickname = String(form.get('nickname') ?? '').trim();
  const registeredChannel = campaign.channel==='인스타그램'?user.profile.instagram:user.profile.blog;
  const channel = allowedChannel(registeredChannel, campaign.channel);
  if (!nickname || nickname.length > 40 || !channel || form.get('consent') !== 'on') redirect(path + '?message=invalid');
  const db = database();
  if (!db) redirect(path + '?message=unavailable');
  let message = 'sent';
  try {
    const result = await db`
      WITH eligible AS (
        SELECT c.id FROM infl_campaigns c LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
        WHERE c.id=${campaignId} AND c.closes_at>now() AND
          (d.campaign_id IS NULL OR (d.review_status='approved' AND d.starts_at<=now() AND d.channel=${campaign.channel}))),
        registered AS (INSERT INTO infl_applications (campaign_id,subject,nickname,channel_url)
          SELECT id,${user.id},${nickname},${channel} FROM eligible ON CONFLICT DO NOTHING RETURNING id)
      SELECT EXISTS(SELECT 1 FROM eligible) AS eligible, EXISTS(SELECT 1 FROM registered) AS registered`;
    if (!result[0].eligible) message='closed';
    else if (!result[0].registered) message='duplicate';
  } catch { message='unavailable'; }
  redirect((message === 'sent' || message === 'duplicate' ? '/activity' : path) + '?message=' + message);
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function memberAction(form: FormData) {
  const user = await requireCreator('/activity');
  const db = database();
  if (!db) redirect('/activity?message=unavailable');
  const id = String(form.get('id'));
  if (!uuid.test(id)) redirect('/activity?message=invalid');
  let message='changed';
  try {
    if (form.get('intent') === 'reserve') {
      const local=String(form.get('visit'));
      const visit = new Date(local + ':00+09:00');
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local) || !Number.isFinite(visit.getTime()) || visit.getTime()<=Date.now()) message='invalid';
      else {
        const result = await db`UPDATE infl_applications SET visit_at=${visit.toISOString()}, status='requested'
          WHERE id=${id} AND subject=${user.id} AND status='selected' RETURNING id`;
        if (result.length) message='updated';
      }
    } else if (form.get('intent') === 'review') {
      const rows = await db`SELECT campaign_id FROM infl_applications
        WHERE id=${id} AND subject=${user.id} AND status IN ('visited','revision')`;
      const campaign=rows[0]? (await publicCampaign(String(rows[0].campaign_id)))?.campaign:undefined;
      const review = allowedChannel(form.get('review'), campaign?.channel ?? '');
      if (!review) message='invalid';
      else {
        const result=await db`UPDATE infl_applications SET review_url=${review},review_note=NULL,status='submitted'
          WHERE id=${id} AND subject=${user.id} AND campaign_id=${campaign?.id ?? ''} AND status IN ('visited','revision') RETURNING id`;
        if (result.length) message='updated';
      }
    }
  } catch { message='unavailable'; }
  redirect('/activity?message='+message);
}

const transitions = {
  confirm: ['requested','confirmed'], visit: ['confirmed','visited'],
  approve: ['submitted','complete'], revise: ['submitted','revision'],
} as const;
export async function operatorAction(form: FormData) {
  const user = await requireOperator('/manage');
  const db = database();
  if (!db) redirect('/manage?message=unavailable');
  const id = String(form.get('id'));
  const intent = String(form.get('intent'));
  if (!uuid.test(id)) redirect('/manage?message=invalid');
  let message = 'changed';
  try {
    if (intent === 'select') {
      const row=await db`SELECT infl_select(${user.id}, ${id}::uuid) AS ok`;
      if(row[0].ok) message='updated';
    } else if (Object.hasOwn(transitions, intent)) {
      const [before,after] = transitions[intent as keyof typeof transitions];
      const note = intent === 'revise' ? String(form.get('note')??'').trim() : '';
      if (intent==='revise' && (!note || note.length>300)) message='invalid';
      else {
        const result=await db`UPDATE infl_applications a SET status=${after},review_note=${note || null}
          WHERE a.id=${id} AND a.status=${before}
          AND (${after} <> 'visited' OR a.visit_at <= now())
          AND EXISTS(SELECT 1 FROM infl_operators o WHERE o.subject=${user.id} AND o.campaign_id=a.campaign_id) RETURNING a.id`;
        if(result.length) message='updated';
      }
    }
  } catch { message='unavailable'; }
  redirect('/manage?message='+message);
}
