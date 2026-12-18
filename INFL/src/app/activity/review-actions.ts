'use server';
import {redirect} from 'next/navigation';
import {createHash} from 'node:crypto';
import {database} from '@/lib/data';
import {requireCreator} from '@/lib/member-access';
import {publicCampaign} from '@/lib/campaign-catalog';
import {applicationIdPattern,parseRevision,reviewInput,reviewImageType,reviewWindow,MAX_REVIEW_IMAGE_BYTES} from '@/lib/review-validation';
import {PLACE_CHANNEL,placeFeedbackInput} from '@/lib/place-validation';
import {submitReview} from '@/lib/reviews';

export async function sendReview(form:FormData){
  const user=await requireCreator('/activity');
  const id=form.get('id'),revision=parseRevision(form.get('revision'));
  if(typeof id!=='string'||!applicationIdPattern.test(id)||revision===null)redirect('/activity?message=invalid');
  const db=database();if(!db)redirect('/activity?message=unavailable');
  let message='changed';
  try{
    const rows=await db`SELECT a.campaign_id,a.status,a.review_revision,a.review_resubmit_due_at,d.review_due_at
      FROM infl_applications a LEFT JOIN infl_campaign_details d ON d.campaign_id=a.campaign_id
      WHERE a.id=${id} AND a.subject=${user.id} AND a.status IN ('visited','revision')`;
    const row=rows[0];
    if(row&&Number(row.review_revision)===revision){
      const campaign=(await publicCampaign(String(row.campaign_id)))?.campaign;
      if(!campaign)message='changed';
      else if(!reviewWindow(row.status,row.review_due_at,row.review_resubmit_due_at))message='review_closed';
      else{
        const input=campaign.channel===PLACE_CHANNEL?placeFeedbackInput(form):reviewInput(form,campaign.channel),file=form.get('screenshot');
        let image:{type:string;base64:string;sha256:string}|null=null;
        let validImage=true;
        if(file instanceof File&&file.size>0){
          if(file.size>MAX_REVIEW_IMAGE_BYTES)validImage=false;
          else{
            const bytes=new Uint8Array(await file.arrayBuffer()),type=reviewImageType(bytes);
            if(!type||file.type!==type)validImage=false;
            else image={type,base64:Buffer.from(bytes).toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex')};
          }
        }
        if(!input||!validImage||((campaign.channel==='인스타그램'||campaign.channel===PLACE_CHANNEL)&&!image))message='review_invalid';
        else if(await submitReview(id,user.id,revision,campaign.channel,input,image))message='review_sent';
      }
    }
  }catch{message='unavailable';}
  redirect('/activity?filter=review&message='+message);
}
