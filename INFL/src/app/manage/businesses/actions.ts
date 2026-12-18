'use server';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireMember } from '@/lib/data';
import { isMemberAdmin } from '@/lib/member-directory';
import { reviewBusiness } from '@/lib/member-profiles';

export async function decideBusiness(form:FormData) {
  const admin=await requireMember('/manage/businesses');
  if (!isMemberAdmin(admin.id)) notFound();
  const subject=form.get('subject'), rev=form.get('revision'), decision=form.get('decision'), note=form.get('reason');
  const reason=typeof note==='string'?note.trim():'';
  if(typeof subject!=='string'||!subject||subject.length>512||typeof rev!=='string'||!/^\d+$/.test(rev)||
     !Number.isSafeInteger(Number(rev))||!(decision==='approve'||decision==='reject')||
     (decision==='reject'&&(!reason||reason.length>300))) redirect('/manage/businesses?result=invalid');
  let result='changed';
  try {if(await reviewBusiness(subject,Number(rev),admin.id,decision==='approve',reason)) result='saved';}
  catch {result='unavailable';}
  revalidatePath('/manage/businesses');
  redirect('/manage/businesses?result='+result);
}
