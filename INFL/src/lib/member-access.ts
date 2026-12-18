import 'server-only';
import { redirect } from 'next/navigation';
import { requireMember } from './data';
import { getProfile } from './member-profiles';
import { isMemberAdmin } from './member-directory';
import { canOperate, canCreate } from './member-validation';

export async function requireCreator(path:string) {
  const user=await requireMember(path);
  const profile=await getProfile(user.id);
  if (!profile || !canCreate(profile)) redirect('/onboarding?role=creator');
  return {...user,profile};
}
export async function requireOperator(path:string) {
  const user=await requireMember(path);
  if (isMemberAdmin(user.id)) return user;
  const profile=await getProfile(user.id);
  if (!canOperate(profile,false)) redirect('/onboarding?role=business');
  return user;
}
