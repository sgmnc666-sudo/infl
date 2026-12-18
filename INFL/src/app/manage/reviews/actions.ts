'use server';
import {redirect} from 'next/navigation';
import {requireOperator} from '@/lib/member-access';
import {isMemberAdmin} from '@/lib/member-directory';
import {applicationIdPattern,parseRevision} from '@/lib/review-validation';
import {decideReview} from '@/lib/reviews';

export async function reviewDecision(form:FormData){
  const actor=await requireOperator('/manage');
  const admin=isMemberAdmin(actor.id),path=admin?'/manage/reviews':'/manage';
  const id=form.get('id'),revision=parseRevision(form.get('revision')),decision=form.get('decision'),raw=form.get('reason');
  const note=typeof raw==='string'?raw.trim():'';
  if(typeof id!=='string'||!applicationIdPattern.test(id)||revision===null||revision===0||
    !(decision==='approve'||decision==='revise')||(decision==='revise'&&(!note||note.length>300)))redirect(path+'?message=invalid');
  let message='review_changed';
  try{
    if(await decideReview(id,revision,actor.id,admin,decision==='approve',note,form.get('duplicate_ack')==='on'))
      message=decision==='approve'?'review_approved':'review_revision';
  }catch{message='unavailable';}
  redirect(path+'?message='+message);
}
