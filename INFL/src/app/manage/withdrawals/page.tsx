import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireMember,koreanDate} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {withdrawalQueue,type Withdrawal} from '@/lib/withdrawals';
import {processWithdrawal} from './actions';
export const dynamic='force-dynamic';
const tabs=[['pending','출금 신청'],['approved','송금 승인'],['paid','입금 완료'],['rejected','반려']] as const;
const messages:Record<string,string>={saved:'처리 결과를 저장했어요.',changed:'상태가 변경되었거나 처리 권한·잔액 조건이 맞지 않아요.',invalid:'필수 입력값과 확인란을 확인해 주세요.',unavailable:'처리하지 못했어요. 이미 등록된 이체 확인번호나 서버 상태를 확인해 주세요.'};
const fmt=(n:number)=>n.toLocaleString('ko-KR');
export default async function AdminWithdrawals({searchParams}:{searchParams:Promise<{page?:string;status?:string;result?:string}>}){
  const admin=await requireMember('/manage/withdrawals');if(!isMemberAdmin(admin.id))notFound();
  const p=await searchParams,status=tabs.some(([v])=>v===p.status)?p.status!:'pending',page=Math.max(1,Math.min(100000,parseInt(p.page??'1',10)||1));
  let rows:Withdrawal[]|null;try{rows=await withdrawalQueue(status,page);}catch{rows=null;}
  const link=(n:number)=>'/manage/withdrawals?'+new URLSearchParams({status,page:String(n)});
  return <section className="member-shell">
    <h2>출금 관리</h2>
    <p>승인은 송금 허가이며 실제 입금 완료가 아닙니다. 외부에서 송금 후 이체 확인번호와 실제 입금액을 기록하세요.</p>
    <nav className="activity-filters">{tabs.map(([v,label])=><Link key={v} href={'?status='+v} aria-current={status===v?'page':undefined}>{label}</Link>)}</nav>
    {p.result&&Object.hasOwn(messages,p.result)&&<p role="status" className="member-notice">{messages[p.result]}</p>}
    {!rows?<p>출금 목록을 불러오지 못했어요.</p>:!rows.length?<p>처리 내역이 없습니다.</p>:rows.slice(0,30).map(row=>{
      const ownApproval=row.status==='approved'&&row.approved_by===admin.id;
      return <article className="member-card" key={row.id}>
        <h3>{fmt(row.amount)}P · {tabs.find(([v])=>v===row.status)?.[1]}</h3>
        <p>회원 ID: <code>{row.owner_subject}</code></p><p>{row.bank_name} ****{row.account_last4} · {row.holder_mask}</p><p>신청 {koreanDate(row.created_at)}</p>
        {row.rejection_reason&&<p>반려 사유: {row.rejection_reason}</p>}
        {row.paid_amount_krw!==null&&<p>실제 입금 확인 {fmt(row.paid_amount_krw)}원</p>}
        {row.status==='pending'&&<form action={processWithdrawal} className="member-form">
          <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.revision}/>
          <label className="member-check"><input type="checkbox" name="confirm" required/>신청 및 승인 조건을 확인했습니다.</label><button name="decision" value="approve">송금 승인</button>
        </form>}
        {ownApproval&&<>
          <a className="member-link" href={'/api/manage/withdrawal-account/'+row.id} target="_blank" rel="noreferrer">송금 계좌 전체 정보 확인 (접근 기록 저장)</a>
          <form action={processWithdrawal} className="member-form">
            <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.revision}/>
            <label>외부 이체 확인번호<input name="reference" required maxLength={120}/></label>
            <label>실제 입금액(원)<input name="paid_amount" type="number" required min={1} max={2147483647} step="1"/></label>
            <label className="member-check"><input type="checkbox" name="confirm" required/>외부 이체를 완료했고 실제 입금액과 확인번호를 검증했습니다.</label>
            <button name="decision" value="paid">입금 완료 기록</button>
          </form>
        </>}
        {row.status==='approved'&&!ownApproval&&<p>다른 관리자가 송금 승인한 건입니다. 승인 관리자만 계좌 확인 및 최종 처리할 수 있어요.</p>}
        {(row.status==='pending'||ownApproval)&&<details><summary>출금 반려</summary><form action={processWithdrawal} className="member-form">
          <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.revision}/>
          <label>반려 사유<textarea name="reason" required maxLength={300}/></label>
          <label className="member-check"><input type="checkbox" name="confirm" required/>실제 송금이 없음을 확인했습니다. 반려하면 신청 포인트가 복구됩니다.</label>
          <button name="decision" value="reject">반려·복구</button>
        </form></details>}
      </article>;
    })}
    <nav className="flex gap-3">{page>1&&<Link href={link(page-1)}>이전</Link>}{(rows?.length??0)>30&&<Link href={link(page+1)}>다음</Link>}</nav>
  </section>;
}
