'use server';
import {notFound,redirect} from 'next/navigation';
import {requireMember} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {ledgerId} from '@/lib/point-validation';
import {reverseReward} from '@/lib/points';
export async function reversePoints(form:FormData){
  const admin=await requireMember('/manage/points');
  if(!isMemberAdmin(admin.id))notFound();
  const id=ledgerId(form.get('id')),raw=form.get('reason'),reason=typeof raw==='string'?raw.trim():'';
  if(!id||!reason||reason.length>300||form.get('confirm')!=='on')redirect('/manage/points?result=invalid');
  let result='changed';try{if(await reverseReward(id,admin.id,reason))result='saved';}catch{result='unavailable';}
  redirect('/manage/points?result='+result);
}
