import 'server-only';
import {directory} from './member-directory';
import type {placeProfileInput} from './place-validation';
export type PlaceProfile={nickname:string;profile_url:string};
export async function getPlaceProfile(subject:string):Promise<PlaceProfile|null>{
  const rows=await directory().prepare("SELECT n.nickname,n.profile_url FROM infl_place_profiles n JOIN infl_member_profiles p ON p.subject=n.subject WHERE n.subject=? AND p.role='creator' AND p.status='active'").bind(subject).all<PlaceProfile>();
  return rows.results[0]??null;
}
export async function savePlaceProfile(subject:string,input:NonNullable<ReturnType<typeof placeProfileInput>>){
  const r=await directory().prepare(`INSERT INTO infl_place_profiles(subject,nickname,profile_url)
    SELECT subject,?,? FROM infl_member_profiles WHERE subject=? AND role='creator' AND status='active'
    ON CONFLICT(subject) DO UPDATE SET nickname=excluded.nickname,profile_url=excluded.profile_url,updated_at=CURRENT_TIMESTAMP`)
    .bind(input.nickname,input.profileURL,subject).run();
  return r.meta.changes===1;
}
