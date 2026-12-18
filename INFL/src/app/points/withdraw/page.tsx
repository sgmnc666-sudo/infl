import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {requireCreator} from '@/lib/member-access';
import {pointSummary} from '@/lib/points';
import {getBank,myWithdrawals,withdrawalsEnabled} from '@/lib/withdrawals';
import {banks,canWithdraw} from '@/lib/withdrawal-validation';
import {MIN_WITHDRAWAL} from '@/lib/point-validation';
import {koreanDate} from '@/lib/data';
import {registerBank,submitWithdrawal} from './actions';
import '@/app/activity/panel.css';
export const dynamic='force-dynamic';
const labels:Record<string,string>={pending:'출금 대기',approved:'송금 승인',paid:'입금 처리 완료',rejected:'반려·포인트 복구'};
const notices:Record<string,string>={disabled:'출금 운영 설정이 아직 활성화되지 않았어요.',invalid:'입력값과 확인란을 다시 확인해 주세요.',account_saved:'계좌 정보를 안전하게 저장했어요.',requested:'출금 신청을 접수하고 포인트를 차감했어요.',changed:'계좌가 변경되었거나 이미 처리 중인 출금이 있어요.',unavailable:'출금 처리에 실패했어요. 잔액과 운영 설정을 확인해 주세요.'};
const fmt=(n:string|number)=>BigInt(n).toLocaleString('ko-KR');
export default async function Withdraw({searchParams}:{searchParams:Promise<{result?:string;page?:string}>}){
  const user=await requireCreator('/points/withdraw'),p=await searchParams,page=Math.max(1,Math.min(100000,parseInt(p.page??'1',10)||1));
  let bank:Awaited<ReturnType<typeof getBank>>,summary:Awaited<ReturnType<typeof pointSummary>>,rows:Awaited<ReturnType<typeof myWithdrawals>>;
  try{[bank,summary,rows]=await Promise.all([getBank(user.id),pointSummary(user.id),myWithdrawals(user.id,page)]);}catch{return <main className="member-shell campaign-main"><h1>출금 신청</h1><p>출금 정보를 불러오지 못했어요.</p></main>;}
  const enabled=withdrawalsEnabled(),outstanding=!!summary&&BigInt(summary.pending_withdrawal)>0n,ready=enabled&&!!bank&&!!summary&&!outstanding&&canWithdraw(summary.balance);
  return <main className="member-shell campaign-main">
    <h1>출금 신청</h1>
    {p.result&&Object.hasOwn(notices,p.result)&&<p role="status" className="member-notice">{notices[p.result]}</p>}
    <section className="member-card"><h2>보유 포인트</h2><strong>{summary?fmt(summary.balance)+'P':'조회 불가'}</strong>
      <p>최소 {fmt(MIN_WITHDRAWAL)}P · 신청 즉시 차감, 반려 시 복구</p>
      {!enabled&&<p className="member-notice">현재 출금 운영 설정을 준비 중이에요.</p>}
    </section>
    <section className="member-card">
      <h2>정산 계좌</h2>{bank&&<p>{bank.bank_name} · ****{bank.account_last4} · {bank.holder_mask}</p>}
      {enabled&&<form className="member-form" action={registerBank}>
        <label>은행<select required name="bank" defaultValue={bank?.bank_name??banks[0]}>{banks.map(b=><option key={b}>{b}</option>)}</select></label>
        <label>계좌번호<input required name="account" inputMode="numeric" maxLength={30} autoComplete="off"/></label>
        <label>예금주<input required name="holder" maxLength={40} autoComplete="off"/></label>
        <label className="member-check"><input type="checkbox" required name="consent"/>출금 처리 목적으로 계좌 정보를 암호화해 저장하는 데 동의합니다.</label>
        <button>{bank?'계좌 변경':'계좌 등록'}</button>
      </form>}
    </section>
    {enabled&&<section className="member-card">
      <h2>출금 요청</h2>
      {ready?<form action={submitWithdrawal} className="member-form">
        <input type="hidden" name="id" value={randomUUID()}/><input type="hidden" name="revision" value={bank!.revision}/>
        <label>출금 포인트<input required name="amount" type="number" step="1" min={MIN_WITHDRAWAL} max={Math.min(2147483647,Number(summary!.balance))}/></label>
        <p>입금은 운영자의 확인 후 수동 처리됩니다. 이미 진행 중인 출금이 있으면 추가 신청할 수 없어요.</p>
        <label className="member-check"><input required type="checkbox" name="confirm"/>등록 계좌와 신청 금액을 확인했고 포인트 즉시 차감에 동의합니다.</label>
        <button>출금 신청</button>
      </form>:<p>{outstanding?'이미 처리 중인 출금 신청이 있어요. 완료 또는 반려 후 다시 신청할 수 있습니다.':'등록 계좌와 최소 출금 가능 포인트가 필요해요.'}</p>}
    </section>}
    <section className="member-card"><h2>출금 내역</h2>
      {!rows?<p>출금 내역 조회 불가</p>:!rows.length?<p>출금 내역이 없어요.</p>:rows.slice(0,30).map(row=><article key={row.id} className="member-card">
        <h3>{fmt(row.amount)}P · {labels[row.status]??row.status}</h3><p>{row.bank_name} ****{row.account_last4} · {row.holder_mask}</p>
        <p>신청 {koreanDate(row.created_at)}</p>{row.rejection_reason&&<p>반려 사유: {row.rejection_reason}</p>}
        {row.paid_amount_krw!==null&&<p>입금 확인: {fmt(row.paid_amount_krw)}원</p>}
      </article>)}
      <nav className="flex gap-3">{page>1&&<Link href={'?page='+(page-1)}>이전</Link>}{(rows?.length??0)>30&&<Link href={'?page='+(page+1)}>다음</Link>}</nav>
    </section>
    <Link className="member-link" href="/points">포인트 내역</Link>
  </main>;
}
