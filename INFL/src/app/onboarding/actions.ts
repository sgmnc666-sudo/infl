'use server';
import { redirect } from 'next/navigation';
import {requireCreator} from '@/lib/member-access';
import {placeProfileInput} from '@/lib/place-validation';
import {savePlaceProfile} from '@/lib/place-profiles';
import { requireMember } from '@/lib/data';
import { isMemberAdmin } from '@/lib/member-directory';
import { registerCreator, submitBusiness } from '@/lib/member-profiles';
import { normalizeReferralCode } from '@/lib/point-validation';
import { creatorInput, validBusinessNumber, certificateType, MAX_CERTIFICATE_BYTES } from '@/lib/member-validation';

export async function saveCreator(form:FormData) {
  const user=await requireMember('/onboarding?role=creator');
  if (isMemberAdmin(user.id)) redirect('/manage');
  const input=creatorInput(form);
  const referral=normalizeReferralCode(form.get('referral'));
  if(referral===null) redirect('/onboarding?role=creator&result=referral');
  const next='/onboarding?role=creator'+(referral?'&ref='+encodeURIComponent(referral):'');
  if (!input) redirect(next+'&result=invalid');
  let result='changed';
  try { if(await registerCreator(user.id,input,referral)) result='saved'; else if(referral)result='referral'; }
  catch {result='unavailable';}
  redirect(next+'&result='+result);
}
export async function saveBusiness(form:FormData) {
  const user=await requireMember('/onboarding?role=business');
  if (isMemberAdmin(user.id)) redirect('/manage');
  const raw=form.get('name'), name=typeof raw==='string'?raw.trim():'';
  const number=validBusinessNumber(form.get('business_number'));
  const file=form.get('certificate');
  if (!name || name.length>100 || !number || !(file instanceof File) ||
      file.size<12 || file.size>MAX_CERTIFICATE_BYTES || form.get('consent')!=='on')
    redirect('/onboarding?role=business&result=invalid');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const type=certificateType(bytes);
  if (!type || file.type!==type) redirect('/onboarding?role=business&result=invalid');
  let result='changed';
  try {
    if(await submitBusiness(user.id,name,number,type,Buffer.from(bytes).toString('base64'))) result='saved';
  } catch {result='unavailable';}
  redirect('/onboarding?role=business&result='+result);
}

export async function savePlace(form:FormData) {
  const user=await requireCreator('/onboarding');
  const input=placeProfileInput(form);
  if(!input)redirect('/onboarding?place_result=invalid');
  let result='changed';
  try{if(await savePlaceProfile(user.id,input))result='saved';}catch{result='unavailable';}
  redirect('/onboarding?place_result='+result);
}
