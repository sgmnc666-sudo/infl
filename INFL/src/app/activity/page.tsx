import { developmentPreview } from "@/lib/development";
import DevelopmentPanel from "@/components/DevelopmentPanel";
import Link from 'next/link';
import { campaigns } from '@/lib/campaigns';
import { database, requireMember, readData, labels, koreanDate, type Entry } from '@/lib/data';
import { memberAction } from './actions';
import { Panel } from './Panel';

export const dynamic='force-dynamic';
export default async function Activity({searchParams}:{searchParams:Promise<{message?:string}>}) {
  if (developmentPreview) return <DevelopmentPanel view="activity"/>;
  const user=await requireMember('/activity');
  const db=database();
  const records=db && await readData(()=>db`SELECT id,campaign_id,status,created_at,review_note,review_url,visit_at FROM infl_applications WHERE subject=${user.id} ORDER BY created_at DESC`) as Entry[]|null;
  const operators=db && await readData(()=>db`SELECT 1 FROM infl_operators WHERE subject=${user.id} LIMIT 1`);
  return <Panel title="내 활동" message={(await searchParams).message}>
    <h2>내 신청 내역</h2>
    {records===null?<p className="member-card">지금은 신청 내역을 불러올 수 없어요. 잠시 후 다시 확인해 주세요.</p>:
      !records.length?<section className="member-card"><p>아직 신청한 캠페인이 없어요.</p><Link className="member-link" href="/">첫 캠페인 찾아보기</Link></section>:
      records.map(row=>{
        const campaign=campaigns.find(c=>c.id===row.campaign_id);
        return <article className="member-card" key={row.id}>
          <div className="member-head">{campaign && <img src={campaign.image} alt=""/>}<div><span className="member-tag">{labels[row.status]}</span><h2>{campaign?.title??row.campaign_id}</h2></div></div>
          <p className="member-meta">신청일 {koreanDate(row.created_at)}</p>
          {row.visit_at&&<p>{row.status==='requested'?'희망 방문 일시':'방문 일시'} · {koreanDate(row.visit_at)}</p>}
          {row.status==='selected'&&<form action={memberAction} className="member-form"><input type="hidden" name="id" value={row.id}/><input type="hidden" name="intent" value="reserve"/><label>희망 방문 일시 (한국 시간)<input type="datetime-local" required name="visit"/></label><button>일정 확인 요청</button></form>}
          {row.review_note&&<p>보완 요청 · {row.review_note}</p>}
          {(row.status==='visited'||row.status==='revision')&&<form action={memberAction} className="member-form"><input type="hidden" name="id" value={row.id}/><input type="hidden" name="intent" value="review"/><label>{campaign?.channel==='인스타그램'?'인스타그램':'네이버 블로그'} 리뷰 주소<input type="url" name="review" required defaultValue={row.review_url??''}/></label><button>리뷰 링크 제출</button></form>}
          {row.review_url&&<a className="member-link" href={row.review_url} target="_blank" rel="noreferrer">제출한 리뷰 열기</a>}
        </article>;
      })}
    <details><summary>내 계정 정보</summary><p>{user.name||'회원'} · 계정 ID <code>{user.id}</code></p></details>
    {!!operators?.length&&<p><Link className="member-link" href="/manage">담당 캠페인 관리</Link></p>}
    <p><Link className="member-link" href="/logout">로그아웃</Link></p>
  </Panel>;
}
