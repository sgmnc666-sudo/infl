import Link from 'next/link';
import type {DashboardData} from '@/lib/admin-dashboard';
import {metricLabel} from '@/lib/dashboard-metrics';
import {labels} from '@/lib/data';

const modules=[
  ['회원 관리','/manage/members','회원 검색 및 메모'],
  ['사업자 승인','/manage/businesses','등록증 심사 및 승인·반려'],
  ['전체 캠페인','/manage/inventory','모집 현황 및 승인 상태'],
  ['캠페인 심사','/manage/campaign-review','등록 캠페인 승인·반려'],
  ['전체 신청 현황','/manage/applications','신청·선정·방문 진행 상태'],
  ['후기 검수','/manage/reviews','제출 후기 및 중복 의심 검수'],
  ['포인트 관리','/manage/points','추천 보상 및 회수'],
  ['출금 관리','/manage/withdrawals','승인·반려 및 입금 기록'],
  ['담당 캠페인','/manage?view=assigned','본인 담당 캠페인 선정·방문 처리'],
] as const;
function Stat({label,value,unit,href,preview=false}:{label:string;value:unknown;unit?:string;href?:string;preview?:boolean}){
  const content=<><span>{label}</span><strong>{metricLabel(value,unit)}</strong>{value==null&&<small>조회 불가</small>}</>;
  return href&&!preview?<Link className="dashboard-stat" href={href}>{content}</Link>:<div className="dashboard-stat">{content}</div>;
}
export default function AdminDashboard({data,preview=false}:{data?:DashboardData;preview?:boolean}){
  const m=data?.members,c=data?.campaigns,a=data?.applications,r=data?.reviews,p=data?.points,w=data?.withdrawals;
  const unavailable=!!data&&Object.values(data).some(v=>v===null);
  return <div className="admin-dashboard">
    <div className="dashboard-heading"><div><h2>통합 운영 대시보드</h2><p>{preview?'개발 미리보기 · 운영 데이터에 연결하지 않습니다.':'서비스 전체 운영 상황 및 처리 대기 업무'}</p></div>{!preview&&<Link className="manage-action secondary" href="/manage">새로 조회</Link>}</div>
    {unavailable&&<p className="manage-notice" role="status">일부 데이터베이스 또는 마이그레이션에 연결하지 못했어요. — 표시는 0건이 아닌 조회 불가입니다.</p>}
    <section aria-labelledby="queue-heading"><h3 id="queue-heading">처리 대기 업무</h3><div className="dashboard-grid dashboard-queue">
      <Stat label="사업자 승인" value={m?.business_pending} unit="건" href="/manage/businesses" preview={preview}/>
      <Stat label="캠페인 승인" value={c?.pending} unit="건" href="/manage/campaign-review" preview={preview}/>
      <Stat label="후기 검수" value={r?.pending} unit="건" href="/manage/reviews" preview={preview}/>
      <Stat label="출금 신청" value={w?.pending} unit="건" href="/manage/withdrawals?status=pending" preview={preview}/>
      <Stat label="송금 승인 후 처리" value={w?.approved} unit="건" href="/manage/withdrawals?status=approved" preview={preview}/>
      <Stat label="중복 의심 후기" value={r?.duplicate} unit="건" href="/manage/reviews" preview={preview}/>
    </div></section>
    <section aria-labelledby="overview-heading"><h3 id="overview-heading">운영 현황</h3><div className="dashboard-grid">
      <Stat label="전체 가입 계정" value={m?.total} unit="명" href="/manage/members" preview={preview}/>
      <Stat label="최근 7일 가입" value={m?.new_week} unit="명" preview={preview}/>
      <Stat label="인플루언서" value={m?.creators} unit="명" preview={preview}/>
      <Stat label="승인 사업자" value={m?.business_approved} unit="곳" preview={preview}/>
      <Stat label="회원 유형 미등록" value={m?.unregistered} unit="명" preview={preview}/>
      <Stat label="사업자 신청 포함 전체" value={m?.businesses} unit="곳" preview={preview}/>
      <Stat label="전체 캠페인" value={c?.total} unit="건" href="/manage/inventory" preview={preview}/>
      <Stat label="모집 중" value={c?.open} unit="건" href="/manage/inventory?status=open" preview={preview}/>
      <Stat label="전체 신청" value={a?.total} unit="건" href="/manage/applications" preview={preview}/>
      <Stat label="최근 7일 신청" value={a?.new_week} unit="건" preview={preview}/>
      <Stat label="후기 검수 완료" value={a?.complete} unit="건" href="/manage/applications?status=complete" preview={preview}/>
      <Stat label="기존 제출본 검수 대기" value={r?.legacy} unit="건" href="/manage/reviews" preview={preview}/>
    </div></section>
    <section aria-labelledby="workflow-heading"><h3 id="workflow-heading">신청 진행 단계</h3><div className="dashboard-grid">
      {Object.entries(labels).map(([status,label])=><Stat key={status} label={label} value={a?.[status as keyof NonNullable<DashboardData['applications']>]} unit="건" href={'/manage/applications?status='+status} preview={preview}/>)}
    </div></section>
    <section aria-labelledby="settlement-heading"><h3 id="settlement-heading">포인트 및 정산</h3><p className="dashboard-caption">포인트와 실제 입금 원화는 별도 표시됩니다. 승인 건은 입금 완료가 아닙니다.</p><div className="dashboard-grid">
      <Stat label="누적 추천 보상" value={p?.reward} unit="P" href="/manage/points" preview={preview}/>
      <Stat label="누적 보상 회수" value={p?.reversal} unit="P" preview={preview}/>
      <Stat label="양수 잔액 합계" value={p?.positive_balance} unit="P" preview={preview}/>
      <Stat label="음수 잔액 합계 (절댓값)" value={p?.negative_balance} unit="P" preview={preview}/>
      <Stat label="원장 순잔액" value={p?.net_balance} unit="P" preview={preview}/>
      <Stat label="신청 대기 출금액" value={w?.pending_points} unit="P" href="/manage/withdrawals?status=pending" preview={preview}/>
      <Stat label="승인 후 미입금" value={w?.approved_points} unit="P" href="/manage/withdrawals?status=approved" preview={preview}/>
      <Stat label="입금 완료" value={w?.paid} unit="건" href="/manage/withdrawals?status=paid" preview={preview}/>
      <Stat label="기록된 실제 입금액" value={w?.paid_krw} unit="원" preview={preview}/>
      <Stat label="반려 출금" value={w?.rejected} unit="건" href="/manage/withdrawals?status=rejected" preview={preview}/>
    </div></section>
    <section aria-labelledby="module-heading"><h3 id="module-heading">관리 메뉴</h3><div className="dashboard-module-grid">
      {modules.map(([title,href,desc])=>preview?<div key={href} className="dashboard-module"><strong>{title}</strong><span>{desc}</span></div>:<Link key={href} className="dashboard-module" href={href}><strong>{title} <span aria-hidden="true">→</span></strong><span>{desc}</span></Link>)}
    </div></section>
    <p className="dashboard-caption">최근 7일은 조회 시점 기준입니다. 회원(D1)과 활동(PostgreSQL)은 독립 조회됩니다.</p>
  </div>;
}
