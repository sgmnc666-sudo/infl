import Link from 'next/link';
import {redirect,notFound} from 'next/navigation';
import {requireMember,koreanDate} from '@/lib/data';
import {getProfile} from '@/lib/member-profiles';
import {canOperate,categories} from '@/lib/member-validation';
import {ownerCampaigns,displayCampaign,type CampaignRow} from '@/lib/campaign-catalog';
import {campaignChannels,canEditCampaign} from '@/lib/campaign-editor-validation';
import {saveCampaign} from './actions';
import '@/app/activity/panel.css';
export const dynamic='force-dynamic';

const notices:Record<string,string>={saved:'캠페인 심사 요청을 저장했어요.',invalid:'필수 입력값, 일정 순서, 이미지 형식과 크기를 확인해 주세요.',changed:'이미 승인되었거나 수정된 캠페인이에요.',unavailable:'캠페인 저장에 실패했어요.'};
const statuses:Record<string,string>={pending:'승인 대기',approved:'승인 완료',rejected:'반려'};
const local=(date:string|undefined)=>date?new Date(new Date(date).getTime()+9*60*60*1000).toISOString().slice(0,16):'';

function CampaignForm({row}:{row?:CampaignRow}) {
  return <section className="member-card">
    <h2 className="text-xl font-bold">{row?'캠페인 수정':'새 캠페인 등록'}</h2>
    <form className="member-form" action={saveCampaign}>
      <input type="hidden" name="id" value={row?.id??''}/><input type="hidden" name="revision" value={row?.revision??''}/>
      <label>매장명<input required name="title" maxLength={100} defaultValue={row?.title??''}/></label>
      <label>지역 (시·구)<input required name="region" maxLength={100} defaultValue={row?.region??''} placeholder="서울 구로구"/></label>
      <label>상권·동네<input required name="area" maxLength={100} defaultValue={row?.area??''} placeholder="구로디지털단지"/></label>
      <label>매장 주소<input required name="address" maxLength={200} defaultValue={row?.address??''}/></label>
      <label>영업시간<input required name="hours" maxLength={200} defaultValue={row?.hours??''}/></label>
      <label>카테고리<select name="category" required defaultValue={row?.category??categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>활동 채널<select name="channel" required defaultValue={row?.channel??campaignChannels[0]}>{campaignChannels.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>제공 혜택<textarea required name="benefit" maxLength={300} defaultValue={row?.benefit??''}/></label>
      <label>매장·캠페인 소개<textarea required name="description" maxLength={2000} defaultValue={row?.description??''}/></label>
      <label>체험 미션<textarea required name="mission" maxLength={2000} defaultValue={row?.mission??''}/></label>
      <label>모집 인원<input type="number" name="capacity" min={1} max={1000} required defaultValue={row?.capacity??1}/></label>
      <label>신청 시작 (한국 시간)<input type="datetime-local" required name="starts_at" defaultValue={local(row?.starts_at)}/></label>
      <label>신청 마감<input type="datetime-local" required name="closes_at" defaultValue={local(row?.closes_at)}/></label>
      <label>선정 발표<input type="datetime-local" required name="selection_at" defaultValue={local(row?.selection_at)}/></label>
      <label>방문 시작<input type="datetime-local" required name="visit_starts_at" defaultValue={local(row?.visit_starts_at)}/></label>
      <label>방문 종료<input type="datetime-local" required name="visit_ends_at" defaultValue={local(row?.visit_ends_at)}/></label>
      <label>후기 제출 마감<input type="datetime-local" required name="review_due_at" defaultValue={local(row?.review_due_at)}/></label>
      {row&&<img className="max-w-48 rounded-lg" src={'/api/campaign-image/'+row.id} alt="현재 대표 이미지"/>}
      <label>대표 이미지<input type="file" name="image" accept="image/jpeg,image/png" required={!row}/></label>
      <p>JPG 또는 PNG, 512KB 이하. {row?'새 파일을 선택하지 않으면 기존 이미지가 유지됩니다.':''}</p>
      <button>{row?'수정 후 심사 요청':'등록 및 심사 요청'}</button>
      <Link href="/manage/campaigns">목록 돌아가기</Link>
    </form>
  </section>;
}

export default async function PartnerCampaigns({searchParams}:{searchParams:Promise<{edit?:string;new?:string;result?:string}>}) {
  const user=await requireMember('/manage/campaigns');
  if(!canOperate(await getProfile(user.id),false)) redirect('/onboarding?role=business');
  const p=await searchParams;
  let rows:CampaignRow[]|null;
  try {rows=await ownerCampaigns(user.id);} catch {rows=null;}
  if(!rows) return <p className="member-card">캠페인 정보를 불러올 수 없어요.</p>;
  const editing=p.edit?rows.find(row=>row.id===p.edit):undefined;
  if(p.edit&&(!editing||!canEditCampaign(editing.review_status??''))) notFound();
  return <section className="member-shell">
    <div className="flex flex-wrap gap-3 mb-4"><Link className="member-cta" href="/manage/campaigns?new=1">캠페인 등록</Link><Link className="member-link" href="/manage">신청자 관리</Link></div>
    {p.result&&Object.hasOwn(notices,p.result)&&<p role="status" className="member-notice">{notices[p.result]}</p>}
    {(editing||p.new||p.result==='invalid'&&!p.edit)&&<CampaignForm row={editing}/>}
    <h2>내 캠페인</h2>
    {!rows.length&&<p className="member-card">아직 캠페인이 없습니다.</p>}
    {rows.map(row=><article className="member-card" key={row.id}>
      <div className="member-head"><img src={'/api/campaign-image/'+row.id} alt=""/><div><span className="member-tag">{statuses[row.review_status??'']??row.review_status}</span><h2>{displayCampaign(row)?.title??row.id}</h2></div></div>
      <p>{row.channel} · 모집 {row.capacity}명 · 신청 {Number(row.applicants??0)}명</p>
      <p>신청 마감: {koreanDate(row.closes_at)}</p>
      {row.review_status==='rejected'&&<p>반려 사유: {row.review_reason}</p>}
      {canEditCampaign(row.review_status??'')?<Link className="member-link" href={'?edit='+row.id}>수정</Link>:<p>승인된 캠페인의 모집 조건은 변경할 수 없어요.</p>}
    </article>)}
  </section>;
}
