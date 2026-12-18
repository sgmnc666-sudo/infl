import Link from "next/link";
import {isMemberAdmin} from "@/lib/member-directory";
import { developmentPreview } from "@/lib/development";
import DevelopmentPanel from "@/components/DevelopmentPanel";
import { displayCampaign,type CampaignRow } from '@/lib/campaign-catalog';
import { database, readData, labels, koreanDate, type Entry } from '@/lib/data';
import { requireOperator } from '@/lib/member-access';
import { isOccupied } from '@/lib/application-validation';
import { operatorAction } from '../activity/actions';
import {reviewDecision} from './reviews/actions';
import ReviewEvidence from '@/components/ReviewEvidence';
import { messages } from '@/lib/data';
import ManageCardHeader from './ManageCardHeader';
import AdminDashboard from './AdminDashboard';
import {dashboardData} from '@/lib/admin-dashboard';

export const dynamic='force-dynamic';
const task = {
  pending:['select','참여자 선정'], requested:['confirm','예약 확정'],
  confirmed:['visit','방문 완료 확인'],
} as const;
export default async function Manage({searchParams}:{searchParams:Promise<{message?:string;view?:string}>}) {
  if (developmentPreview) return <><AdminDashboard preview/><Link className="manage-action mb-4" href="/manage/members">예시 회원 관리</Link><DevelopmentPanel view="manage"/></>;
  const user=await requireOperator('/manage');
  const params=await searchParams;
  if(isMemberAdmin(user.id)&&params.view!=='assigned'&&!params.message)return <AdminDashboard data={await dashboardData()}/>;
  const db=database();
  const owned=db&&await readData(()=>db`SELECT c.id,c.capacity,c.closes_at,c.selection_finalized_at,d.review_status,d.title,d.area,d.region,d.address,d.hours,d.category,d.channel,d.place_url,d.benefit,
    d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at
    FROM infl_campaigns c JOIN infl_operators o ON o.campaign_id=c.id LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    WHERE o.subject=${user.id} ORDER BY c.id`);
  const entries=owned?.length && db ? await readData(()=>db`SELECT a.id,a.campaign_id,a.nickname,a.channel_url,a.status,a.visit_at,a.review_url,a.review_note,a.created_at,a.motivation,a.content_plan,a.visit_preferences,a.companions,a.visit_note,a.selected_at,a.review_revision,a.review_resubmit_due_at,a.place_nickname,r.feedback_note,
    COALESCE(r.image_sha256 IS NOT NULL,false) AS review_has_image,COALESCE(r.legacy,false) AS review_legacy,
    EXISTS(SELECT 1 FROM infl_review_submissions x WHERE x.application_id<>a.id AND
      ((r.post_key IS NOT NULL AND x.post_key=r.post_key) OR (r.image_sha256 IS NOT NULL AND x.image_sha256=r.image_sha256))) AS review_duplicate
    FROM infl_applications a JOIN infl_operators o ON o.campaign_id=a.campaign_id
    LEFT JOIN infl_review_submissions r ON r.application_id=a.id AND r.revision=a.review_revision
    WHERE o.subject=${user.id} ORDER BY a.created_at DESC`) as Entry[]|null : [];
  const message = params.message;
  return <>
    {!isMemberAdmin(user.id)&&<p className="mb-4"><Link className="manage-action" href="/manage/campaigns">내 캠페인 등록·수정</Link></p>}
    {isMemberAdmin(user.id) && <div className="flex flex-wrap gap-2 mb-4"><Link className="manage-action secondary" href="/manage">통합 대시보드</Link><Link className="manage-action" href="/manage/members">회원 관리</Link><Link className="manage-action" href="/manage/businesses">사업자 승인</Link><Link className="manage-action" href="/manage/campaign-review">캠페인 승인</Link><Link className="manage-action" href="/manage/reviews">후기 검수</Link><Link className="manage-action" href="/manage/points">포인트 관리</Link><Link className="manage-action" href="/manage/withdrawals">출금 관리</Link></div>}
    {message && Object.hasOwn(messages, message) && <p role="status" className="manage-notice">{messages[message]}</p>}
    {!owned||!entries?<p className="member-card">지금은 운영 정보를 불러올 수 없어요.</p>:
      !owned.length?<p className="member-card">담당자로 등록된 캠페인이 없어요.</p>:
      owned.map(item=>{
        const campaign=displayCampaign(item as CampaignRow)??undefined;
        const pending=entries.filter(row=>row.campaign_id===item.id);
        const ready=!item.selection_finalized_at&&Date.parse(item.closes_at)<=Date.now()&&
          (!item.review_status||item.review_status==='approved'&&Date.parse(item.selection_at)<=Date.now());
        const canSelect=ready&&(!item.visit_ends_at||Date.parse(item.visit_ends_at)>Date.now());
        return <section className="member-card" key={item.id}><ManageCardHeader campaign={campaign} fallback={item.id}/><p>신청 {pending.length}명 · 선정 {pending.filter(r=>isOccupied(r.status)).length} / {item.capacity}명</p>
          {item.selection_finalized_at?<p>선정 마감 완료</p>:ready&&<details><summary>선정 마감 및 미선정 처리</summary><form action={operatorAction} className="member-form"><input type="hidden" name="id" value={item.id}/><input type="hidden" name="intent" value="finalize"/><p>남은 신청자는 미선정 처리되며 추가 선정할 수 없어요.</p><button>최종 선정 마감</button></form></details>}
          {!pending.length?<p className="member-meta">첫 신청을 기다리고 있어요.</p>:pending.map(row=>{
            const next=task[row.status as keyof typeof task];
            const expected=row.visit_at?new Date(row.visit_at).toISOString():'';
            return <details key={row.id}><summary>{row.nickname} · {labels[row.status]}</summary>
              <p className="member-meta">{koreanDate(row.created_at)} 신청</p>
              {row.motivation&&<><p style={{whiteSpace:'pre-wrap'}}>지원 동기: {row.motivation}</p><p style={{whiteSpace:'pre-wrap'}}>콘텐츠 계획: {row.content_plan}</p><p>동반 인원: {row.companions}명</p>{Array.isArray(row.visit_preferences)&&row.visit_preferences.map((v,i)=><p key={v}>희망 {i+1}순위 · {koreanDate(v)}</p>)}</>}
              {row.visit_note&&<p>일정 변경 요청 · {row.visit_note}</p>}
              {row.place_nickname&&<p>MY플레이스 닉네임: {row.place_nickname}</p>}
              {row.channel_url&&<p><a className="member-link" href={row.channel_url} target="_blank" rel="noreferrer">활동 채널 열기</a></p>}
              {row.feedback_note&&<p style={{whiteSpace:'pre-wrap'}}>비공개 체험 의견: {row.feedback_note}</p>}
              {row.visit_at&&<p>방문 일정 · {koreanDate(row.visit_at)}</p>}
              {row.review_url&&<a className="member-link" href={row.review_url} target="_blank" rel="noreferrer">리뷰 확인</a>}
              {row.review_note&&<p>보완 사유 · {row.review_note}</p>}
              {row.review_has_image&&<ReviewEvidence id={row.id} revision={row.review_revision} hasImage={row.review_has_image}/>}
              {row.review_legacy&&<p>기존 후기 기록 · 체크리스트 및 중복 검증 미확인</p>}
              {row.review_duplicate&&<p className="manage-notice">중복 의심 후기 · 승인하려면 관리자 확인이 필요해요.</p>}
              {next&&(row.status!=='pending'||canSelect)&&<form action={operatorAction} className="member-form"><input type="hidden" name="id" value={row.id}/><input type="hidden" name="expected_visit" value={expected}/><button name="intent" value={next[0]}>{next[1]}</button></form>}
              {row.status==='requested'&&<form action={operatorAction} className="member-form"><input type="hidden" name="id" value={row.id}/><input type="hidden" name="expected_visit" value={expected}/><label>일정 변경 사유<input name="note" required maxLength={300}/></label><button name="intent" value="reschedule">다른 일정 요청</button></form>}
              {row.status==='submitted'&&row.review_revision>0&&<form action={reviewDecision} className="member-form">
                <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.review_revision}/>
                <label>리뷰 보완 사유 (보완 요청 시 필수)<textarea maxLength={300} name="reason"/></label>
                <div className="flex flex-wrap gap-2">{!row.review_duplicate&&<button name="decision" value="approve">후기 승인</button>}<button name="decision" value="revise">보완 요청</button></div>
              </form>}
              {row.status==='submitted'&&row.review_revision===0&&<p>기존 제출 기록을 확인할 수 없어요. 운영자에게 문의해 주세요.</p>}

            </details>;
          })}
        </section>;
      })}
  </>;
}
