import Link from 'next/link';
import {adminCampaigns} from '@/lib/admin-dashboard';
import {koreanDate} from '@/lib/data';
import {campaignFilters,safeFilter,safePage,metricLabel} from '@/lib/dashboard-metrics';
export const dynamic='force-dynamic';
const names={all:'전체',open:'모집 중',pending:'승인 대기',approved:'승인 완료',rejected:'반려',legacy:'기존 등록'} as const;
export default async function Inventory({searchParams}:{searchParams:Promise<{status?:string;page?:string}>}){
  const p=await searchParams,status=safeFilter(p.status,campaignFilters,'all'),page=safePage(p.page);
  const rows=await adminCampaigns(status,page);
  const url=(s:string,n:number)=>'/manage/inventory?'+new URLSearchParams({status:s,page:String(n)});
  return <section className="dashboard-list"><h2>전체 캠페인</h2><p className="dashboard-caption">전체 등록 캠페인과 신청 인원을 조회합니다. 승인 완료는 현재 모집 중과 별개입니다.</p>
    <nav className="dashboard-filters" aria-label="캠페인 상태 필터">{campaignFilters.map(s=><Link key={s} href={url(s,1)} aria-current={status===s?'page':undefined}>{names[s]}</Link>)}</nav>
    {!rows?<p className="member-card" role="status">캠페인 정보를 불러올 수 없어요.</p>:!rows.length?<p className="member-card">조회된 캠페인이 없어요.</p>:rows.slice(0,30).map(row=><article key={row.id} className="member-card dashboard-list-row">
      <div><h3>{row.title??row.id}</h3><p>{row.channel??'기존 등록'} · 신청 {metricLabel(row.applicants,'명')} / 모집 {row.capacity}명</p><p>모집 마감 {koreanDate(row.closes_at)}{row.selection_finalized_at?' · 선정 마감 완료':''}</p></div>
      <div><span className="manage-tag">{row.open?'모집 중':names[(row.review_status??'legacy') as keyof typeof names]??'미확인'}</span><Link className="member-link" href={'/manage/applications?'+new URLSearchParams({campaign:row.id})}>신청 현황</Link>{row.review_status==='pending'&&<Link className="member-link" href="/manage/campaign-review">심사 목록</Link>}</div>
    </article>)}
    <nav className="dashboard-filters" aria-label="캠페인 목록 페이지">{page>1&&<Link href={url(status,page-1)}>이전</Link>}<span>{page} 페이지</span>{(rows?.length??0)>30&&<Link href={url(status,page+1)}>다음</Link>}</nav>
  </section>;
}
