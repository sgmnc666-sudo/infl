import {developmentPreview} from '@/lib/development';
import DevelopmentPanel from '@/components/DevelopmentPanel';
import Link from 'next/link';
import {displayCampaign,type CampaignRow} from '@/lib/campaign-catalog';
import {database,readData,labels,koreanDate,type Entry} from '@/lib/data';
import {requireCreator} from '@/lib/member-access';
import {activityGroup,localVisitInput,mayCancel} from '@/lib/application-validation';
import {memberAction} from './actions';
import {sendReview} from './review-actions';
import {reviewWindow} from '@/lib/review-validation';
import ReviewEvidence from '@/components/ReviewEvidence';
import {Panel} from './Panel';

export const dynamic='force-dynamic';
const filters=[['all','전체'],['pending','신청 중'],['selected','선정·방문 예약'],['review','후기 제출'],['complete','완료'],['inactive','미선정·취소']] as const;
const stages=['신청','선정','방문','후기 제출','승인'];
function stage(status:string){return status==='pending'?0:['selected','requested','confirmed'].includes(status)?1:status==='visited'?2:['submitted','revision'].includes(status)?3:status==='complete'?4:-1;}
function Progress({status}:{status:string}) {
  const current=stage(status);
  if(current<0)return null;
  return <ol className="activity-steps" aria-label="활동 진행 단계">
    {stages.map((label,index)=><li key={label} className={index<=current?'done':''} aria-current={index===current?'step':undefined}>{label}</li>)}
  </ol>;
}
export default async function Activity({searchParams}:{searchParams:Promise<{message?:string;filter?:string}>}) {
  if(developmentPreview)return <DevelopmentPanel view="activity"/>;
  const user=await requireCreator('/activity');
  const db=database();
  const records=db&&await readData(()=>db`SELECT a.id,a.campaign_id,a.status,a.created_at,a.review_note,a.review_url,a.visit_at,
    a.motivation,a.content_plan,a.visit_preferences,a.companions,a.visit_note,a.selected_at,
    a.review_revision,a.review_resubmit_due_at,a.place_nickname,r.feedback_note,COALESCE(r.image_sha256 IS NOT NULL,false) AS review_has_image,COALESCE(r.legacy,false) AS review_legacy,
    c.capacity,c.closes_at,d.review_status,d.title,d.area,d.region,d.address,d.hours,d.category,d.channel,d.place_url,d.benefit,
    d.description,d.mission,d.starts_at,d.selection_at,d.visit_starts_at,d.visit_ends_at,d.review_due_at
    FROM infl_applications a JOIN infl_campaigns c ON c.id=a.campaign_id LEFT JOIN infl_campaign_details d ON d.campaign_id=c.id
    LEFT JOIN infl_review_submissions r ON r.application_id=a.id AND r.revision=a.review_revision
    WHERE a.subject=${user.id} ORDER BY a.created_at DESC`) as (Entry&CampaignRow)[]|null;
  const params=await searchParams;
  const filter=filters.some(([key])=>key===params.filter)?params.filter:'all';
  const visible=records?.filter(row=>filter==='all'||activityGroup(row.status)===filter);
  return <Panel title="내 활동" message={params.message}>
    <nav className="activity-filters" aria-label="활동 상태 필터">{filters.map(([key,label])=><Link key={key} href={'/activity?filter='+key} aria-current={filter===key?'page':undefined}>{label}{records?' '+records.filter(r=>key==='all'||activityGroup(r.status)===key).length:''}</Link>)}</nav>
    {records===null?<p className="member-card">지금은 신청 내역을 불러올 수 없어요. 잠시 후 다시 확인해 주세요.</p>:
      !visible?.length?<section className="member-card"><p>표시할 활동이 없어요.</p><Link className="member-link" href="/">캠페인 찾아보기</Link></section>:
      visible.map(row=>{
        const campaign=displayCampaign({...row,id:row.campaign_id});
        const preferences=Array.isArray(row.visit_preferences)?row.visit_preferences:[];
        const validPreferences=preferences.filter(v=>Date.parse(v)>Date.now());
        return <article className="member-card" key={row.id}>
          <div className="member-head">{campaign&&<img src={campaign.image} alt=""/>}<div><span className="member-tag">{labels[row.status]}</span><h2>{campaign?.title??row.campaign_id}</h2></div></div>
          <Progress status={row.status}/>
          <p className="member-meta">신청일 {koreanDate(row.created_at)}</p>
          {row.selected_at&&<p>선정일 {koreanDate(row.selected_at)}</p>}
          {row.motivation&&<details><summary>제출한 지원서</summary><p style={{whiteSpace:'pre-wrap'}}>지원 동기: {row.motivation}</p><p style={{whiteSpace:'pre-wrap'}}>콘텐츠 계획: {row.content_plan}</p><p>동반 {row.companions}명</p>{preferences.map((v,i)=><p key={v}>희망 {i+1}순위: {koreanDate(v)}</p>)}</details>}
          {row.visit_at&&<p>{row.status==='requested'?'희망 방문 일시':'방문 일시'} · {koreanDate(row.visit_at)}</p>}
          {row.visit_note&&<p>일정 변경 요청: {row.visit_note}</p>}
          {(row.status==='selected'||row.status==='requested')&&<form action={memberAction} className="member-form">
            <input type="hidden" name="id" value={row.id}/><input type="hidden" name="intent" value="reserve"/>
            <label>희망 방문 일시 (한국 시간)<input type="datetime-local" required name="visit" min={localVisitInput(campaign?.visitStartsAt)||undefined} max={localVisitInput(campaign?.visitEndsAt)||undefined} defaultValue={localVisitInput(row.visit_at??validPreferences[0])}/></label>
            {validPreferences.length>0&&<p className="member-meta">등록한 희망 일시: {validPreferences.map(v=>koreanDate(v)).join(' / ')}</p>}
            <button>{row.status==='requested'?'희망 일정 수정':'일정 확인 요청'}</button>
          </form>}
          {mayCancel(row.status,row.visit_at,campaign??{})&&<details><summary>신청 취소</summary><form action={memberAction} className="member-form"><input type="hidden" name="id" value={row.id}/><input type="hidden" name="intent" value="cancel"/><p>취소한 신청서는 다시 접수할 수 없어요.</p><button>신청 취소 확정</button></form></details>}
          {row.review_note&&<p>보완 요청 · {row.review_note}</p>}
          {(row.status==='visited'||row.status==='revision')&&<>
            {row.status==='revision'&&row.review_resubmit_due_at&&<p>보완 제출 마감: {koreanDate(row.review_resubmit_due_at)}</p>}
            {row.status==='visited'&&campaign?.reviewDueAt&&<p>후기 제출 마감: {koreanDate(campaign.reviewDueAt)}</p>}
            {reviewWindow(row.status,campaign?.reviewDueAt,row.review_resubmit_due_at)?<form action={sendReview} className="member-form">
              <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.review_revision}/>
              {campaign?.channel==='플레이스'?<>
                <label>비공개 체험 의견 (20~500자)<textarea required name="feedback" minLength={20} maxLength={500} defaultValue={row.feedback_note??''}/></label>
                <label>본인 영수증 사진 (필수)<input type="file" name="screenshot" accept="image/jpeg,image/png" required/></label>
                <p className="member-meta">JPG/PNG 512KB 이하. 매장명·방문일·이용 내역만 남기고 카드번호, 연락처 등 개인정보는 가려 주세요.</p>
                <label className="member-check"><input type="checkbox" name="receipt_confirm" required/>직접 방문한 본인의 실제 영수증입니다.</label>
                <label className="member-check"><input type="checkbox" name="private_feedback_confirm" required/>비공개 체험 의견이며 공개 리뷰 작성·별점은 완료 조건이 아닙니다.</label>
              </>:<>
              <label>{campaign?.channel==='인스타그램'?'인스타그램 게시물·릴스':'네이버 블로그 게시물'} 주소<input type="url" name="review" maxLength={2048} required defaultValue={row.review_url??''}/></label>
              <label>후기 캡처 ({campaign?.channel==='인스타그램'?'필수':'선택'})<input type="file" name="screenshot" accept="image/jpeg,image/png" required={campaign?.channel==='인스타그램'}/></label>
              <p className="member-meta">JPG/PNG 512KB 이하. 관계없는 개인정보는 가려 주세요.</p>
              <label className="member-check"><input type="checkbox" name="mission" required/>캠페인의 체험 미션을 확인했고 실제 경험을 작성했어요.</label>
              <label className="member-check"><input type="checkbox" name="disclosure" required/>경제적 이해관계(제공 혜택 등)를 게시물에 명확히 표시했어요.</label>
              <label className="member-check"><input type="checkbox" name="public" required/>검수자가 게시물을 볼 수 있는 공개 상태예요.</label>
              </>}
              <button>{row.status==='revision'?'보완 자료 다시 제출':campaign?.channel==='플레이스'?'방문 증빙 제출':'후기 제출'}</button>
            </form>:<p className="member-notice">후기 제출 기한이 지났어요.</p>}
          </>}
          {row.place_nickname&&<p>MY플레이스 닉네임: {row.place_nickname}</p>}
          {row.feedback_note&&<p style={{whiteSpace:'pre-wrap'}}>제출한 비공개 의견: {row.feedback_note}</p>}
          {row.review_url&&<a className="member-link" href={row.review_url} target="_blank" rel="noreferrer">제출한 리뷰 열기</a>}
          {row.review_revision>0&&row.review_has_image&&<ReviewEvidence id={row.id} revision={row.review_revision} hasImage={row.review_has_image}/>}

        </article>;
      })}
    <details><summary>내 계정 정보</summary><p>{user.name||'회원'} · 계정 ID <code>{user.id}</code></p></details>
    <p><Link className="member-link" href="/points">포인트·추천인</Link></p>
    <p><Link className="member-link" href="/onboarding">회원 정보</Link></p>
    <p><Link className="member-link" href="/logout">로그아웃</Link></p>
  </Panel>;
}
