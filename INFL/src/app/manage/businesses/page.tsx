import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/lib/data';
import { isMemberAdmin } from '@/lib/member-directory';
import { pendingBusinesses, type Profile } from '@/lib/member-profiles';
import { decideBusiness } from './actions';
export const dynamic='force-dynamic';
const messages:Record<string,string>={saved:'심사 결과를 저장했어요.',changed:'이미 처리되었거나 서류가 변경되었어요.',invalid:'반려 사유 등 입력값을 확인해 주세요.',unavailable:'서버에 연결할 수 없어요.'};
export default async function Businesses({searchParams}:{searchParams:Promise<{page?:string;result?:string}>}) {
  const admin=await requireMember('/manage/businesses');
  if(!isMemberAdmin(admin.id)) notFound();
  const params=await searchParams;
  const page=Math.max(1,Math.min(100000,parseInt(params.page??'1',10)||1));
  let rows:Profile[];
  try {rows=await pendingBusinesses(page);}
  catch {return <section className="member-card"><h2>사업자 승인</h2><p>심사 목록을 불러올 수 없어요.</p></section>;}
  return <section>
    <h2 className="mb-3 text-xl font-bold">사업자 승인 대기</h2>
    {params.result&&Object.hasOwn(messages,params.result)&&<p role="status" className="manage-notice">{messages[params.result]}</p>}
    {!rows.length&&<p className="member-card">승인 대기 중인 사업자가 없어요.</p>}
    {rows.slice(0,30).map(row=><article className="member-card" key={row.subject}>
      <h3 className="font-bold text-lg">{row.name}</h3>
      <p>사업자등록번호: {row.business_number}</p>
      <p>신청일: {row.updated_at} (UTC)</p>
      <a className="member-link" href={'/api/manage/business-certificate?'+new URLSearchParams({subject:row.subject,revision:String(row.revision)})}>사업자등록증 확인 (다운로드)</a>
      <form className="member-form" action={decideBusiness}>
        <input type="hidden" name="subject" value={row.subject}/><input type="hidden" name="revision" value={row.revision}/>
        <label>반려 사유 (반려할 때 필수)<textarea name="reason" maxLength={300}/></label>
        <div className="flex flex-wrap gap-2"><button name="decision" value="approve">승인</button><button name="decision" value="reject">반려</button></div>
      </form>
    </article>)}
    <nav aria-label="승인 대기 목록 페이지" className="flex gap-4">{page>1&&<Link href={'?page='+(page-1)}>이전</Link>}{rows.length>30&&<Link href={'?page='+(page+1)}>다음</Link>}</nav>
  </section>;
}
