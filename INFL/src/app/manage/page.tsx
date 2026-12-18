import Link from "next/link";
import {isMemberAdmin} from "@/lib/member-directory";
import { developmentPreview } from "@/lib/development";
import DevelopmentPanel from "@/components/DevelopmentPanel";
import { displayCampaign,type CampaignRow } from '@/lib/campaign-catalog';
import { database, readData, labels, koreanDate, type Entry } from '@/lib/data';
import { requireOperator } from '@/lib/member-access';
import { operatorAction } from '../activity/actions';
import { messages } from '@/lib/data';
import ManageCardHeader from './ManageCardHeader';

export const dynamic='force-dynamic';
const task = {
  pending:['select','참여자 선정'], requested:['confirm','예약 확정'],
  confirmed:['visit','방문 완료 확인'], submitted:['approve','리뷰 승인'],
} as const;
export default async function Manage({searchParams}:{searchParams:Promise<{message?:string}>}) {
  if (developmentPreview) return <><Link className="manage-action mb-4" href="/manage/members">회원 관리</Link><DevelopmentPanel view="manage"/></>;
  const user=await requireOperator('/manage');
  const db=database();
  const owned=db&&await readData(()=>db`SELECT c.id,c.capacity,c.closes_at,d.review_status,d.title,d.area,d.region,d.address,d.hours,d.category,d.channel,d.benefit,
    d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at
    FROM infl_campaigns c JOIN infl_operators o ON o.campaign_id=c.id LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    WHERE o.subject=${user.id} ORDER BY c.id`);
  const entries=owned?.length && db ? await readData(()=>db`SELECT a.id,a.campaign_id,a.nickname,a.channel_url,a.status,a.visit_at,a.review_url,a.review_note,a.created_at
    FROM infl_applications a JOIN infl_operators o ON o.campaign_id=a.campaign_id
    WHERE o.subject=${user.id} ORDER BY a.created_at DESC`) as Entry[]|null : [];
  const message = (await searchParams).message;
  return <>
    {!isMemberAdmin(user.id)&&<p className="mb-4"><Link className="manage-action" href="/manage/campaigns">내 캠페인 등록·수정</Link></p>}
    {isMemberAdmin(user.id) && <div className="flex flex-wrap gap-2 mb-4"><Link className="manage-action" href="/manage/members">회원 관리</Link><Link className="manage-action" href="/manage/businesses">사업자 승인</Link><Link className="manage-action" href="/manage/campaign-review">캠페인 승인</Link></div>}
    {message && Object.hasOwn(messages, message) && <p role="status" className="manage-notice">{messages[message]}</p>}
    {!owned||!entries?<p className="member-card">지금은 운영 정보를 불러올 수 없어요.</p>:
      !owned.length?<p className="member-card">담당자로 등록된 캠페인이 없어요.</p>:
      owned.map(item=>{
        const campaign=displayCampaign(item as CampaignRow)??undefined;
        const pending=entries.filter(row=>row.campaign_id===item.id);
        return <section className="member-card" key={item.id}><ManageCardHeader campaign={campaign} fallback={item.id}/><p>신청 {pending.length}명 · 선정 {pending.filter(r=>r.status!=='pending').length} / {item.capacity}명</p>
          {!pending.length?<p className="member-meta">첫 신청을 기다리고 있어요.</p>:pending.map(row=>{
            const next=task[row.status as keyof typeof task];
            return <details key={row.id}><summary>{row.nickname} · {labels[row.status]}</summary>
              <p className="member-meta">{koreanDate(row.created_at)} 신청</p>
              <p><a className="member-link" href={row.channel_url} target="_blank" rel="noreferrer">활동 채널 열기</a></p>
              {row.visit_at&&<p>방문 일정 · {koreanDate(row.visit_at)}</p>}
              {row.review_url&&<a className="member-link" href={row.review_url} target="_blank" rel="noreferrer">리뷰 확인</a>}
              {row.review_note&&<p>보완 사유 · {row.review_note}</p>}
              {next&&<form action={operatorAction} className="member-form"><input type="hidden" name="id" value={row.id}/><button name="intent" value={next[0]}>{next[1]}</button></form>}
              {row.status==='submitted'&&<form action={operatorAction} className="member-form"><input type="hidden" name="id" value={row.id}/><label>리뷰 보완 사유<input required maxLength={300} name="note"/></label><button name="intent" value="revise">보완 요청 보내기</button></form>}
            </details>;
          })}
        </section>;
      })}
  </>;
}
