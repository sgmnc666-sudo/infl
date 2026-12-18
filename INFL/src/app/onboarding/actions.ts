'use server';
import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/data';
import { isMemberAdmin } from '@/lib/member-directory';
import { registerCreator, submitBusiness } from '@/lib/member-profiles';
import { creatorInput, validBusinessNumber, certificateType, MAX_CERTIFICATE_BYTES } from '@/lib/member-validation';

export async function saveCreator(form:FormData) {
  const user=await requireMember('/onboarding?role=creator');
  if (isMemberAdmin(user.id)) redirect('/manage');
  const input=creatorInput(form);
  if (!input) redirect('/onboarding?role=creator&result=invalid');
  let result='changed';
  try { if(await registerCreator(user.id,input)) result='saved'; }
  catch {result='unavailable';}
  redirect('/onboarding?role=creator&result='+result);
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
