import Link from 'next/link';
import {notFound} from 'next/navigation';
import {requireMember} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {pendingCampaigns,displayCampaign,type CampaignRow} from '@/lib/campaign-catalog';
import CampaignSummary from '@/components/CampaignSummary';
import {reviewCampaign} from './actions';
export const dynamic='force-dynamic';
const notices:Record<string,string>={saved:'심사 완료',changed:'이미 수정되었거나 모집 시작일이 지났어요.',invalid:'심사 입력값을 확인해 주세요.',unavailable:'서버 오류로 심사하지 못했어요.'};
export default async function CampaignReview({searchParams}:{searchParams:Promise<{page?:string;result?:string}>}) {
  const admin=await requireMember('/manage/campaign-review');
  if(!isMemberAdmin(admin.id))notFound();
  const p=await searchParams,page=Math.min(100000,Math.max(1,parseInt(p.page??'1',10)||1));
  let rows:CampaignRow[]|null;try{rows=await pendingCampaigns(page);}catch{rows=null;}
  return <section>
    <h2 className="text-xl font-bold mb-4">캠페인 승인 대기</h2>
    {p.result&&Object.hasOwn(notices,p.result)&&<p className="manage-notice" role="status">{notices[p.result]}</p>}
    {!rows?<p>심사 목록을 불러오지 못했어요.</p>:!rows.length?<p>심사 대기 캠페인이 없어요.</p>:rows.slice(0,30).map(row=>{
      const campaign=displayCampaign(row);if(!campaign)return null;
      return <article key={row.id} className="member-card">
        <CampaignSummary campaign={campaign}/>
        <form className="member-form" action={reviewCampaign}>
          <input type="hidden" name="id" value={row.id}/><input type="hidden" name="revision" value={row.revision??''}/>
          {row.channel==='플레이스'&&<label className="member-check"><input type="checkbox" name="place_policy"/>공개 리뷰 작성·별점·평가 내용과 혜택을 연계하지 않는 캠페인인지 확인했습니다.</label>}
          <label>반려 사유 (반려 시 필수)<textarea name="reason" maxLength={300}/></label>
          <div className="flex flex-wrap gap-2"><button name="decision" value="approve">승인</button><button name="decision" value="reject">반려</button></div>
        </form>
      </article>;
    })}
    <nav className="flex gap-3" aria-label="심사 목록 페이지">{page>1&&<Link href={'?page='+(page-1)}>이전</Link>}{(rows?.length??0)>30&&<Link href={'?page='+(page+1)}>다음</Link>}</nav>
  </section>;
}
