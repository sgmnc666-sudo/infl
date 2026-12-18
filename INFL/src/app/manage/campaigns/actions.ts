'use server';
import {redirect} from 'next/navigation';
import {requireMember} from '@/lib/data';
import {getProfile} from '@/lib/member-profiles';
import {canOperate} from '@/lib/member-validation';
import {campaignInput,campaignImageType,campaignIdPattern,MAX_CAMPAIGN_IMAGE_BYTES} from '@/lib/campaign-editor-validation';
import {createCampaign,editCampaign} from '@/lib/campaign-catalog';
import {randomUUID} from 'node:crypto';
export async function saveCampaign(form:FormData) {
  const user=await requireMember('/manage/campaigns');
  if(!canOperate(await getProfile(user.id),false)) redirect('/onboarding?role=business');
  const id=form.get('id'),rev=form.get('revision');
  const editing=typeof id==='string'&&id!=='';
  const errorPath='/manage/campaigns'+(editing&&campaignIdPattern.test(id)?'?edit='+encodeURIComponent(id)+'&result=':'?new=1&result=');
  if(editing&&(!campaignIdPattern.test(id)||typeof rev!=='string'||!/^\d+$/.test(rev)||!Number.isSafeInteger(Number(rev)))) redirect(errorPath+'invalid');
  const input=campaignInput(form);
  if(!input) redirect(errorPath+'invalid');
  const file=form.get('image');
  let type:string|null=null,base64:string|null=null;
  if(file instanceof File&&file.size>0) {
    if(file.size>MAX_CAMPAIGN_IMAGE_BYTES) redirect(errorPath+'invalid');
    const bytes=new Uint8Array(await file.arrayBuffer());
    type=campaignImageType(bytes);
    if(!type||file.type!==type) redirect(errorPath+'invalid');
    base64=Buffer.from(bytes).toString('base64');
  }
  if(!editing&&(!type||!base64)) redirect(errorPath+'invalid');
  let result='changed';
  try {
    const ok=editing?await editCampaign(id,user.id,Number(rev),input,type,base64):
      await createCampaign(randomUUID(),user.id,input,type!,base64!);
    if(ok) result='saved';
  } catch {result='unavailable';}
  redirect(result==='saved'?'/manage/campaigns?result=saved':errorPath+result);
}
