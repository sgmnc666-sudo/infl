import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireMember,koreanDate} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {rewardsForAdmin,type RewardEntry} from '@/lib/points';
import {reversePoints} from './actions';
export const dynamic='force-dynamic';
const messages:Record<string,string>={saved:'회수 기록을 추가했어요.',changed:'이미 회수됐거나 지급 내역이 없어요.',invalid:'회수 사유와 확인을 입력해 주세요.',unavailable:'회수할 수 없어요. 출금 진행 중인 건이나 서버 상태를 확인해 주세요.'};
export default async function PointAdmin({searchParams}:{searchParams:Promise<{page?:string;q?:string;result?:string}>}){
  const admin=await requireMember('/manage/points');if(!isMemberAdmin(admin.id))notFound();
  const p=await searchParams,q=typeof p.q==='string'?p.q.trim().slice(0,512):'',page=Math.max(1,Math.min(100000,parseInt(p.page??'1',10)||1));
  let rows:RewardEntry[]|null;try{rows=await rewardsForAdmin(page,q);}catch{rows=null;}
  const link=(n:number)=>'/manage/points?'+new URLSearchParams({q,page:String(n)});
  return <section className="member-shell">
    <h2>추천 포인트 거래 관리</h2>
    <form className="member-form" action="/manage/points"><label>회원 ID(추천인 또는 추천받은 회원)<input name="q" defaultValue={q} maxLength={512}/></label><button>검색</button></form>
    {p.result&&Object.hasOwn(messages,p.result)&&<p className="member-notice" role="status">{messages[p.result]}</p>}
    {!rows?<p className="member-card">포인트 기록을 불러올 수 없어요.</p>:!rows.length?<p className="member-card">지급 내역이 없어요.</p>:rows.slice(0,30).map(row=><article key={row.id} className="member-card">
      <h3>{row.amount.toLocaleString('ko-KR')}P · {row.reversed?'회수 완료':'적립 완료'}</h3>
      <p>추천인 <code>{row.owner_subject}</code></p><p>추천받은 회원 <code>{row.invitee_subject}</code></p>
      <p>{koreanDate(row.created_at)} · {row.reason}</p>
      {!row.reversed&&<details><summary>부정 추천 포인트 회수</summary><form className="member-form" action={reversePoints}>
        <input type="hidden" name="id" value={row.id}/><label>회수 사유<textarea name="reason" maxLength={300} required/></label>
        <label className="member-check"><input type="checkbox" name="confirm" required/>해당 추천 보상 {row.amount.toLocaleString('ko-KR')}P 회수를 확인합니다.</label><button>회수 확정</button>
      </form></details>}
    </article>)}
    <nav className="flex gap-3" aria-label="추천 포인트 목록 페이지">{page>1&&<Link href={link(page-1)}>이전</Link>}{(rows?.length??0)>30&&<Link href={link(page+1)}>다음</Link>}</nav>
  </section>;
}
