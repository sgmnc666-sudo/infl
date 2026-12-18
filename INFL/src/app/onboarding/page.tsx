import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/data';
import { isMemberAdmin } from '@/lib/member-directory';
import { getProfile, creatorDetails, type Profile } from '@/lib/member-profiles';
import { normalizeReferralCode } from '@/lib/point-validation';
import { categories } from '@/lib/member-validation';
import {getPlaceProfile,type PlaceProfile} from '@/lib/place-profiles';
import { saveCreator, saveBusiness,savePlace } from './actions';
import '@/app/activity/panel.css';
export const dynamic='force-dynamic';

const notices:Record<string,string>={
  invalid:'입력값과 이미지 형식·용량을 확인해 주세요.',
  changed:'이미 등록되었거나 처리 상태가 변경되었어요.',
  saved:'등록 정보를 저장했어요.',
  referral:'추천인 코드를 확인해 주세요. 존재하지 않는 코드 또는 본인·동일 연락처 추천은 등록할 수 없어요.',
  unavailable:'등록할 수 없어요. 이미 심사 중인 사업자번호인지 확인하거나 잠시 후 다시 시도해 주세요.',
};
export default async function Onboarding({searchParams}:{searchParams:Promise<{role?:string;result?:string;ref?:string;place_result?:string}>}) {
  const params=await searchParams;
  const role=params.role==='business'?'business':params.role==='creator'?'creator':null;
  const ref=normalizeReferralCode(params.ref)??'';
  const next=new URLSearchParams();if(role)next.set('role',role);if(ref&&role==='creator')next.set('ref',ref);
  const user=await requireMember('/onboarding'+(next.size?'?'+next:''));

  if(isMemberAdmin(user.id)) redirect('/manage');
  let profile:Profile|null;
  let details:Awaited<ReturnType<typeof creatorDetails>>=null;
  try {
    profile=await getProfile(user.id);
    if(profile?.role==='creator') details=await creatorDetails(user.id);
  }
  catch {return <main className="member-shell campaign-main"><h1>회원 등록</h1><p className="member-notice">회원 정보를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.</p></main>;}
  let place:PlaceProfile|null=null,placeUnavailable=false;
  if(profile?.role==='creator'){try{place=await getPlaceProfile(user.id);}catch{placeUnavailable=true;}}
  return <main className="member-shell campaign-main">
    <h1>{profile?'내 회원 정보':'회원 유형 선택'}</h1>
    {params.result&&Object.hasOwn(notices,params.result)&&<p role="status" className="member-notice">{notices[params.result]}</p>}
    {profile && <section className="member-card">
      <h2>{profile.name}</h2>
      <p>{profile.role==='creator'?'인플루언서':'사업자'} · {profile.status==='active'?'등록 완료':profile.status==='pending'?'승인 대기':profile.status==='approved'?'승인 완료':'승인 반려'}</p>
      {profile.status==='active'&&<div className="flex flex-wrap gap-2"><Link className="member-cta" href="/activity">내 활동</Link><Link className="member-link" href="/points">포인트·추천인</Link></div>}
      {profile.status==='pending'&&<p>사업자등록증 확인 후 관리 기능을 이용할 수 있어요.</p>}
      {profile.status==='approved'&&<div className="flex flex-wrap gap-2"><Link className="member-cta" href="/manage">파트너 센터</Link><Link className="member-link" href="/manage/campaigns">캠페인 등록·수정</Link></div>}
      {profile.status==='rejected'&&<p>반려 사유: {profile.rejection_reason}</p>}
    </section>}
    {!profile&&<section className="member-card flex flex-wrap gap-3">
      <Link className={role==='creator'?'member-cta':'member-link'} href="/onboarding?role=creator">인플루언서로 가입</Link>
      <Link className={role==='business'?'member-cta':'member-link'} href="/onboarding?role=business">사업자로 가입</Link>
    </section>}
    {((!profile&&role==='creator')||profile?.role==='creator')&&<section className="member-card">
      <h2>{profile?'활동 정보 수정':'인플루언서 정보'}</h2>
      <form action={saveCreator} className="member-form">
        <label>이름<input name="name" required maxLength={100} autoComplete="name" defaultValue={details?.name??user.name??''}/></label>
        <label>휴대전화<input name="phone" required maxLength={20} inputMode="tel" autoComplete="tel" defaultValue={details?.phone??''} placeholder="010-1234-5678"/></label>
        <label>이메일<input name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={details?.email??user.email??''}/></label>
        <label>주 활동 지역<input name="region" required maxLength={100} defaultValue={details?.region??''} placeholder="예: 서울 관악구"/></label>
        <label>관심 카테고리<select name="category" required defaultValue={details?.category??categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>인스타그램 프로필 주소<input type="url" name="instagram" maxLength={2048} defaultValue={details?.instagram??''} placeholder="https://www.instagram.com/계정"/></label>
        <label>네이버 블로그 주소<input type="url" name="blog" maxLength={2048} defaultValue={details?.blog??''} placeholder="https://blog.naver.com/계정"/></label>
        <p>활동 채널을 한 개 이상 등록해 주세요.</p>
        {!profile&&<label>추천인 코드 (선택)<input name="referral" maxLength={16} autoComplete="off" defaultValue={ref} placeholder="16자리 추천인 코드"/></label>}

        <label className="member-check"><input type="checkbox" required name="consent"/>회원 등록 및 활동 관리를 위해 입력 정보를 저장하는 데 동의합니다.</label>
        <button>{profile?'정보 저장':'회원 등록'}</button>
      </form>
    </section>}
    {profile?.role==='creator'&&<section className="member-card"><h2>네이버 플레이스 활동 정보</h2>
      {params.place_result&&Object.hasOwn(notices,params.place_result)&&<p role="status" className="member-notice">{notices[params.place_result]}</p>}
      {placeUnavailable?<p>플레이스 정보를 조회할 수 없어요.</p>:<form action={savePlace} className="member-form">
        <label>MY플레이스 닉네임<input name="place_nickname" required maxLength={20} defaultValue={place?.nickname??''}/></label>
        <label>공개 프로필 URL (선택)<input type="url" name="place_profile_url" maxLength={2048} defaultValue={place?.profile_url??''}/></label>
        <p>실제 방문 확인과 비공개 의견 제출에 사용합니다. 계정 소유권 자동 인증은 아닙니다.</p>
        <label className="member-check"><input type="checkbox" name="place_consent" required/>플레이스 참여를 위해 활동 정보를 저장하는 데 동의합니다.</label>
        <button>{place?'플레이스 정보 수정':'플레이스 등록'}</button>
      </form>}
    </section>}
    {((!profile&&role==='business')||profile?.status==='rejected')&&<section className="member-card">
      <h2>{profile?'사업자 재심사 요청':'사업자 등록'}</h2>
      <form action={saveBusiness} className="member-form">
        <label>회사·매장명<input name="name" required maxLength={100} defaultValue={profile?.name??''}/></label>
        <label>사업자등록번호<input name="business_number" required inputMode="numeric" maxLength={12} defaultValue={profile?.business_number??''} placeholder="000-00-00000"/></label>
        <label>사업자등록증 이미지<input type="file" name="certificate" required accept="image/jpeg,image/png"/></label>
        <p className="member-meta">JPG 또는 PNG, 최대 768KB. 심사 담당자만 확인하며 심사 처리 후 서버에서 등록증 이미지를 삭제합니다.</p>
        <label className="member-check"><input type="checkbox" name="consent" required/>사업자 확인을 위해 등록증 및 사업자 정보를 저장하고 심사 담당자가 확인하는 데 동의합니다.</label>
        <button>승인 요청</button>
      </form>
    </section>}
    <details><summary>내 계정 ID 확인</summary><code>{user.id}</code></details>
    <Link className="member-link" href="/logout">로그아웃</Link>
  </main>;
}
