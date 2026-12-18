import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/data";
import { developmentPreview } from "@/lib/development";
import { isMemberAdmin, listMembers, type Member } from "@/lib/member-directory";
import { saveNote } from "./actions";

export const dynamic="force-dynamic";

export default async function Members({searchParams}:{searchParams:Promise<{q?:string;page?:string;result?:string}>}) {
  if (!developmentPreview) {
    const user=await requireMember("/manage/members");
    if (!isMemberAdmin(user.id)) notFound();
  }
  const params=await searchParams;
  const q=(typeof params.q==="string"?params.q:"").trim().slice(0,100);
  const page=Math.min(100000,Math.max(1,parseInt(params.page||"1",10)||1));
  const example:Member={subject:"example",provider:"kakao",display_name:"인플 예시 회원",joined_at:"2026-12-03",last_login_at:"2026-12-03",admin_note:"",note_version:0};
  let rows:Member[];
  try{rows=developmentPreview
    ? (page===1 && (example.display_name.includes(q)||example.provider===q)?[example]:[])
    : await listMembers(q,page);}catch{return <section className="member-card" role="status"><h2>회원 관리</h2><p>회원 목록을 불러올 수 없어요. 잠시 후 다시 시도해 주세요.</p></section>;}
  const link=(p:number)=>"/manage/members?"+new URLSearchParams({q,page:String(p)});
  return <section aria-label="회원 관리">
    <h2 className="mb-3 text-xl font-bold">회원 관리</h2>
    {!developmentPreview&&<Link className="manage-action mb-4" href="/manage/businesses">사업자 승인 대기</Link>}
    {developmentPreview && <p className="manage-notice">개발 미리보기 · 예시 회원만 표시합니다.</p>}
    <form className="flex flex-wrap gap-2 mb-4" action="/manage/members">
      <input className="rounded-lg border px-3 py-2" aria-label="회원 검색" maxLength={100} name="q" defaultValue={q} placeholder="닉네임 또는 로그인 제공자"/>
      <button className="manage-action">검색</button>
    </form>
    {params.result && <p role="status" className="manage-notice">{params.result==="saved"?"메모를 저장했어요.":params.result==="changed"?"다른 변경이 있어요. 최신 메모를 확인해 주세요.":params.result==="unavailable"?"메모를 저장하지 못했어요. 잠시 후 다시 시도해 주세요.":"입력 내용을 다시 확인해 주세요."}</p>}
    {!rows.length && <p className="member-card">표시할 회원이 없어요.</p>}
    {rows.slice(0,30).map(row=><article key={row.subject} className="member-card">
      <h3 className="font-bold text-lg">{row.display_name}</h3>
      <p>{row.role==='creator'?'인플루언서':row.role==='business'?'사업자':'유형 미등록'} · {row.status==='active'?'등록 완료':row.status==='pending'?'승인 대기':row.status==='approved'?'승인 완료':row.status==='rejected'?'반려':'-'}</p>
      <p>{row.provider} · 등록일 {row.joined_at.slice(0,10)} · 최근 로그인 {row.last_login_at.slice(0,10)} (UTC)</p>
      {!developmentPreview && <form className="member-form" action={saveNote}>
        <input type="hidden" name="subject" value={row.subject}/><input type="hidden" name="revision" value={row.note_version}/>
        <label>관리 메모<textarea name="note" maxLength={300} defaultValue={row.admin_note}/></label><button>메모 저장</button>
      </form>}
    </article>)}
    <nav aria-label="회원 목록 페이지" className="flex gap-4">{page>1&&<Link href={link(page-1)}>이전 페이지</Link>}{rows.length>30&&<Link href={link(page+1)}>다음 페이지</Link>}</nav>
  </section>;
}
