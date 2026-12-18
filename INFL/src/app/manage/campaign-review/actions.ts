'use server';
import {notFound,redirect} from 'next/navigation';
import {requireMember} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {decideCampaign} from '@/lib/campaign-catalog';
import {campaignIdPattern} from '@/lib/campaign-editor-validation';
export async function reviewCampaign(form:FormData) {
  const admin=await requireMember('/manage/campaign-review');
  if(!isMemberAdmin(admin.id)) notFound();
  const id=form.get('id'),rev=form.get('revision'),decision=form.get('decision'),raw=form.get('reason');
  const reason=typeof raw==='string'?raw.trim():'';
  if(typeof id!=='string'||!campaignIdPattern.test(id)||typeof rev!=='string'||!/^\d+$/.test(rev)||!Number.isSafeInteger(Number(rev))||
    !(decision==='approve'||decision==='reject')||(decision==='reject'&&(!reason||reason.length>300))) redirect('/manage/campaign-review?result=invalid');
  let result='changed';
  try {if(await decideCampaign(id,Number(rev),admin.id,decision==='approve',reason,form.get('place_policy')==='on'))result='saved';}
  catch {result='unavailable';}
  redirect('/manage/campaign-review?result='+result);
}
