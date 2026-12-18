import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireMember,koreanDate,messages} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {reviewQueue,type ReviewRow} from '@/lib/reviews';
import {reviewDecision} from './actions';
import ReviewEvidence from '@/components/ReviewEvidence';
import {campaigns} from '@/lib/campaigns';
import '@/app/activity/panel.css';
export const dynamic='force-dynamic';
const filters=[['all','전체'],['인스타그램','인스타그램'],['블로그','네이버 블로그'],['플레이스','네이버 플레이스'],['기존','기존 제출']] as const;
export default async function Reviews({searchParams}:{searchParams:Promise<{channel?:string;page?:string;message?:string}>}){
  const admin=await requireMember('/manage/reviews');if(!isMemberAdmin(admin.id))notFound();
  const p=await searchParams,channel=filters.some(([v])=>v===p.channel)?p.channel!:'all';
  const page=Math.max(1,Math.min(100000,parseInt(p.page??'1',10)||1));
  let rows:ReviewRow[]|null;try{rows=await reviewQueue(page,channel);}catch{rows=null;}
  const pageLink=(n:number)=>'/manage/reviews?'+new URLSearchParams({channel,page:String(n)});
  return <section className="member-shell">
    <h2>후기 검수 대기</h2>
    <nav className="activity-filters" aria-label="채널별 검수 필터">{filters.map(([v,label])=><Link key={v} href={'?channel='+encodeURIComponent(v)} aria-current={v===channel?'page':undefined}>{label}</Link>)}</nav>
    {p.message&&Object.hasOwn(messages,p.message)&&<p className="member-notice" role="status">{messages[p.message]}</p>}
    {!rows?<p className="member-card">후기 검수 목록을 불러올 수 없어요.</p>:!rows.length?<p className="member-card">검수 대기 후기가 없어요.</p>:rows.slice(0,30).map(row=>{
      const duplicate=row.duplicate_post||row.duplicate_image;
      return <article className="member-card" key={row.application_id+'-'+row.revision}>
        <span className="member-tag">{row.channel}</span>
        <h2>{row.title??campaigns.find(c=>c.id===row.campaign_id)?.title??row.campaign_id}</h2>
        <p>{row.nickname} · 제출본 {row.revision}차</p>
        {!row.legacy&&<p className="member-meta">제출 {koreanDate(row.submitted_at)}</p>}
        {row.channel==='플레이스'?<><p>MY플레이스 닉네임: {row.place_nickname??'미등록'}</p><p style={{whiteSpace:'pre-wrap'}}>비공개 의견: {row.feedback_note}</p><p>본인 방문 영수증과 실제 체험 여부만 확인하세요. 공개 리뷰 또는 긍정적 평가는 승인 조건이 아닙니다.</p></>:row.legacy?<p>기존 제출본 · 자동 체크리스트·중복 검증 대상이 아닌 기록입니다.</p>:<p>미션·공개 상태·경제적 이해관계 표시를 회원이 확인했다고 제출했습니다.</p>}
        {row.post_url&&<p><a className="member-link" href={row.post_url} target="_blank" rel="noreferrer">실제 후기 열기</a></p>}
        <ReviewEvidence id={row.application_id} revision={row.revision} hasImage={row.has_image}/>
        {duplicate&&<p className="member-notice" role="status">{row.duplicate_post?'동일 게시물 링크 의심. ':''}{row.duplicate_image?'동일 이미지·영수증 의심. ':''}원본과 제출자를 직접 확인하세요.</p>}
        <form action={reviewDecision} className="member-form">
          <input type="hidden" name="id" value={row.application_id}/><input type="hidden" name="revision" value={row.revision}/>
          {duplicate&&<label className="member-check"><input type="checkbox" name="duplicate_ack"/>중복 의심 내용을 직접 확인했으며 승인 근거가 있습니다.</label>}
          <label>보완 사유 (보완 요청 시 필수)<textarea name="reason" maxLength={300}/></label>
          <div className="flex flex-wrap gap-2"><button name="decision" value="approve">후기 승인</button><button name="decision" value="revise">보완 요청</button></div>
        </form>
      </article>;
    })}
    <nav className="flex gap-3" aria-label="검수 목록 페이지">{page>1&&<Link href={pageLink(page-1)}>이전</Link>}{(rows?.length??0)>30&&<Link href={pageLink(page+1)}>다음</Link>}</nav>
  </section>;
}
