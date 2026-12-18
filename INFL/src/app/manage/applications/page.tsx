import Link from 'next/link';
import {adminApplications} from '@/lib/admin-dashboard';
import {labels,koreanDate} from '@/lib/data';
import {applicationStatuses,safeFilter,safePage} from '@/lib/dashboard-metrics';
import {campaignIdPattern} from '@/lib/campaign-editor-validation';
export const dynamic='force-dynamic';
export default async function Applications({searchParams}:{searchParams:Promise<{status?:string;page?:string;campaign?:string}>}){
  const p=await searchParams,status=safeFilter(p.status,applicationStatuses,'all'),page=safePage(p.page);
  const campaign=typeof p.campaign==='string'&&campaignIdPattern.test(p.campaign)?p.campaign:'';
  const rows=await adminApplications(status,page,campaign);
  const url=(s:string,n:number)=>'/manage/applications?'+new URLSearchParams({status:s,page:String(n),...(campaign?{campaign}:{})});
  return <section className="dashboard-list">
    <h2>전체 신청 현황</h2><p className="dashboard-caption">전체 캠페인의 진행 상태를 확인합니다. 선정·방문 변경은 담당자에게만 허용됩니다.</p>
    {campaign&&<p>캠페인: {campaign} · <Link className="member-link" href="/manage/applications">전체 캠페인</Link></p>}
    <nav className="dashboard-filters" aria-label="신청 상태 필터">{applicationStatuses.map(s=><Link key={s} href={url(s,1)} aria-current={status===s?'page':undefined}>{s==='all'?'전체':labels[s]}</Link>)}</nav>
    {!rows?<p className="member-card" role="status">신청 정보를 불러올 수 없어요.</p>:!rows.length?<p className="member-card">조회된 신청이 없어요.</p>:rows.slice(0,30).map(row=><article key={row.id} className="member-card dashboard-list-row">
      <div><h3>{row.title??row.campaign_id}</h3><p>{row.nickname} · {koreanDate(row.created_at)}</p>{row.visit_at&&<p>방문 {koreanDate(row.visit_at)}</p>}</div>
      <div><span className="manage-tag">{labels[row.status as keyof typeof labels]??row.status}</span>{row.status==='submitted'&&<Link className="member-link" href="/manage/reviews">검수 목록</Link>}</div>
    </article>)}
    <nav className="dashboard-filters" aria-label="신청 목록 페이지">{page>1&&<Link href={url(status,page-1)}>이전</Link>}<span>{page} 페이지</span>{(rows?.length??0)>30&&<Link href={url(status,page+1)}>다음</Link>}</nav>
  </section>;
}
