'use server';
import {redirect} from 'next/navigation';
import {requireCreator} from '@/lib/member-access';
import {accountInput,integerAmount,withdrawalIdPattern,withdrawalRevision} from '@/lib/withdrawal-validation';
import {saveBank,requestWithdrawal,withdrawalsEnabled} from '@/lib/withdrawals';

export async function registerBank(form:FormData){
  const user=await requireCreator('/points/withdraw');
  if(!withdrawalsEnabled())redirect('/points/withdraw?result=disabled');
  const input=accountInput(form);
  if(!input||form.get('consent')!=='on')redirect('/points/withdraw?result=invalid');
  let result='changed';try{if(await saveBank(user.id,input))result='account_saved';}catch{result='unavailable';}
  redirect('/points/withdraw?result='+result);
}
export async function submitWithdrawal(form:FormData){
  const user=await requireCreator('/points/withdraw');
  if(!withdrawalsEnabled())redirect('/points/withdraw?result=disabled');
  const id=form.get('id'),amount=integerAmount(form.get('amount')),revision=withdrawalRevision(form.get('revision'));
  if(typeof id!=='string'||!withdrawalIdPattern.test(id)||amount===null||revision===null||revision===0||form.get('confirm')!=='on')
    redirect('/points/withdraw?result=invalid');
  let result='changed';
  try{if(await requestWithdrawal(id,user.id,amount,revision))result='requested';}catch{result='unavailable';}
  redirect('/points/withdraw?result='+result);
}
