'use server';
import {notFound,redirect} from 'next/navigation';
import {requireMember} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {withdrawalIdPattern,withdrawalRevision,integerAmount,transferReference} from '@/lib/withdrawal-validation';
import {decideWithdrawal} from '@/lib/withdrawals';

export async function processWithdrawal(form:FormData){
  const admin=await requireMember('/manage/withdrawals');if(!isMemberAdmin(admin.id))notFound();
  const id=form.get('id'),revision=withdrawalRevision(form.get('revision')),action=form.get('decision'),raw=form.get('reason');
  const note=typeof raw==='string'?raw.trim():'',ref=transferReference(form.get('reference')),paid=integerAmount(form.get('paid_amount'),1);
  if(typeof id!=='string'||!withdrawalIdPattern.test(id)||revision===null||!(action==='approve'||action==='reject'||action==='paid')||
    form.get('confirm')!=='on'||(action==='reject'&&(!note||note.length>300))||(action==='paid'&&(!ref||paid===null)))
    redirect('/manage/withdrawals?result=invalid');
  let result='changed';
  try{if(await decideWithdrawal(id,revision,admin.id,action,note,action==='paid'?ref:null,action==='paid'?paid:null,true))result='saved';}
  catch{result='unavailable';}
  const status=action==='paid'?'paid':action==='reject'?'rejected':'approved';
  redirect('/manage/withdrawals?status='+status+'&result='+result);
}
