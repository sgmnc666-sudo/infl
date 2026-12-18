import Link from 'next/link';
import {requireCreator} from '@/lib/member-access';
import {creatorReferral} from '@/lib/referrals';
import {pointSummary,pointHistory} from '@/lib/points';
import {estimatePending,pointsPeriod,REFERRAL_REWARD,MIN_WITHDRAWAL} from '@/lib/point-validation';
import {withdrawalsEnabled} from '@/lib/withdrawals';
import {canWithdraw} from '@/lib/withdrawal-validation';
import {koreanDate} from '@/lib/data';
import '@/app/activity/panel.css';
export const dynamic='force-dynamic';
function format(value:string|number){return BigInt(value).toLocaleString('ko-KR')+'P';}
export default async function Points({searchParams}:{searchParams:Promise<{period?:string;page?:string}>}){
  const user=await requireCreator('/points'),p=await searchParams,period=pointsPeriod(p.period);
  const page=Math.max(1,Math.min(100000,parseInt(p.page??'1',10)||1)),days=period==='all'?0:Number(period);
  let referral:Awaited<ReturnType<typeof creatorReferral>>,summary:Awaited<ReturnType<typeof pointSummary>>,history:Awaited<ReturnType<typeof pointHistory>>;
  try{[referral,summary,history]=await Promise.all([creatorReferral(user.id),pointSummary(user.id),pointHistory(user.id,days,page)]);}
  catch{return <main className="member-shell campaign-main"><h1>포인트·추천인</h1><p>포인트 정보를 불러올 수 없어요.</p></main>;}
  if(!referral||!summary||!history)return <main className="member-shell campaign-main"><h1>포인트·추천인</h1><p>포인트 정보를 불러올 수 없어요.</p></main>;
  const pending=estimatePending(referral.invites,summary.milestones);
  const share='/onboarding?'+new URLSearchParams({role:'creator',ref:referral.code});
  const base=process.env.NEXTAUTH_URL;
  let shareUrl=share;try{if(base)shareUrl=new URL(share,base).href;}catch{}
  const link=(n:number)=>'/points?'+new URLSearchParams({period,page:String(n)});
  return <main className="member-shell campaign-main">
    <h1>포인트·추천인</h1>
    <div className="point-summary">
      <section className="member-card"><h2>보유 포인트</h2><strong>{format(summary.balance)}</strong></section>
      <section className="member-card"><h2>예상 적립 대기</h2><strong>{format(pending)}</strong><p>최초 후기 승인 필요</p></section>
      <section className="member-card"><h2>누적 적립</h2><strong>{format(summary.earned)}</strong><p>회수 {format(summary.reversed)}</p></section>
    </div>
    <section className="member-card">
      <h2>내 추천인 코드</h2><code className="point-code">{referral.code}</code>
      <label className="point-share">가입 링크<input readOnly value={shareUrl} aria-label="추천인 가입 링크"/></label>
      <p>추천 회원이 최초 후기 승인을 받으면 추천한 회원에게 {format(REFERRAL_REWARD)}가 한 번 적립됩니다.</p>
      <p>추천 가입 {referral.invites}명 · 최초 후기 승인 {summary.milestones}명</p>
      <p>예상 적립은 실제 승인 및 추천 자격 검증 결과에 따라 달라질 수 있어요.</p>
    </section>
    <section className="member-card">
      <h2>출금</h2><p>최소 출금 기준 {format(MIN_WITHDRAWAL)} · 정산 대기 {format(summary.pending_withdrawal)}</p>
      {withdrawalsEnabled()&&BigInt(summary.pending_withdrawal)===0n&&canWithdraw(summary.balance)?<Link href="/points/withdraw" className="member-cta">출금 신청</Link>:<button className="member-cta" disabled>{withdrawalsEnabled()?(BigInt(summary.pending_withdrawal)>0n?'출금 처리 중':'최소 출금 포인트 미충족'):'출금 운영 준비 중'}</button>}
      <p><Link href="/points/withdraw" className="member-link">계좌 등록 및 출금 내역</Link></p>
    </section>
    <section className="member-card">
      <h2>포인트 내역</h2>
      <nav className="activity-filters" aria-label="기간 필터">{(['all','30','90'] as const).map(v=><Link key={v} href={'?period='+v} aria-current={v===period?'page':undefined}>{v==='all'?'전체':v+'일'}</Link>)}</nav>
      {!history.length?<p>포인트 내역이 없어요.</p>:<div className="point-table"><table><thead><tr><th>날짜</th><th>구분·사유</th><th>금액</th><th>잔액</th></tr></thead><tbody>{history.slice(0,30).map(row=><tr key={row.id}><td>{koreanDate(row.created_at)}</td><td>{row.kind==='referral_reward'?'추천 보상':row.kind==='referral_reversal'?'부정 추천 회수':row.kind==='withdrawal_debit'?'출금 신청 차감':'출금 반려 복구'}<br/>{row.reason}</td><td>{row.amount>0?'+':''}{format(row.amount)}</td><td>{format(row.balance)}</td></tr>)}</tbody></table></div>}
      <nav className="flex gap-3" aria-label="포인트 내역 페이지">{page>1&&<Link href={link(page-1)}>이전</Link>}{history.length>30&&<Link href={link(page+1)}>다음</Link>}</nav>
    </section>
    <Link className="member-link" href="/activity">내 활동</Link>
  </main>;
}
