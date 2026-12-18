import { developmentPreview } from "@/lib/development";
import DevelopmentPanel from "@/components/DevelopmentPanel";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { campaigns } from '@/lib/campaigns';
import { database, readData, koreanDate, messages } from '@/lib/data';
import CampaignApplication from "@/components/CampaignApplication";
import { requireCreator } from '@/lib/member-access';
import { publicCampaign } from '@/lib/campaign-catalog';
import {getPlaceProfile} from '@/lib/place-profiles';
import {PLACE_CHANNEL} from '@/lib/place-validation';
import { localVisitInput,MAX_COMPANIONS } from '@/lib/application-validation';
import { apply } from '@/app/activity/actions';

export const dynamic='force-dynamic';
export default async function ApplyPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{message?:string}>}) {
  const {id}=await params;
  if (developmentPreview) {
    const demo=campaigns.find(c=>c.id===id);
    if(!demo) notFound();
    return <CampaignApplication campaign={demo}><DevelopmentPanel view="apply" campaignId={id}/></CampaignApplication>;
  }
  const published=await publicCampaign(id);
  if(!published) notFound();
  const campaign=published.campaign;
  const user=await requireCreator('/apply/'+id);
  const isPlace=campaign.channel===PLACE_CHANNEL;
  let place:Awaited<ReturnType<typeof getPlaceProfile>>=null;
  if(isPlace){try{place=await getPlaceProfile(user.id);}catch{/* no application until profile can be loaded */}}
  const registeredChannel=isPlace?place?.nickname:campaign.channel==='인스타그램'?user.profile.instagram:user.profile.blog;
  const db=database();
  const rows=db && await readData(()=>db`SELECT capacity,closes_at,
    EXISTS(SELECT 1 FROM infl_applications a WHERE a.campaign_id=c.id AND a.subject=${user.id}) AS applied
    FROM infl_campaigns c WHERE id=${id}`);
  const item=rows?.[0];
  const message = (await searchParams).message;
  return <CampaignApplication campaign={campaign} capacity={item?.capacity}>
    <p className="campaign-status" role="status">{message && Object.hasOwn(messages, message) && messages[message]}</p>
    {item?.applied?<><p>이미 신청한 캠페인이에요.</p><Link className="campaign-cta" href="/activity">내 신청 보기</Link></>:
      !(item&&published.open)?<><p>{rows===null?'현재 신청 접수를 준비하고 있어요.':'현재 신청을 받지 않는 캠페인이에요.'}</p><Link className="campaign-cta" href="/">다른 캠페인 보기</Link></>:
      !registeredChannel?<><p>이 캠페인에 필요한 활동 채널이 등록되지 않았어요. 신청할 수 없어요.</p><Link className="campaign-cta" href="/onboarding">회원 정보 확인</Link></>:
      <><p className="campaign-note">{koreanDate(item.closes_at)} 마감</p>
      <form action={apply.bind(null,id)} className="campaign-form">
        <label>활동 닉네임<input required maxLength={40} name="nickname" autoComplete="nickname" defaultValue={user.name?.slice(0,40)??''}/></label>
        <label>{isPlace?'MY플레이스 닉네임':'활동 채널 주소'}<input type={isPlace?'text':'url'} readOnly value={registeredChannel} /></label>
        <p className="campaign-note">{isPlace?'실제 방문과 비공개 체험 의견만 제출하며, 공개 리뷰 작성은 선택입니다.':'등록한 활동 채널 주소입니다.'}</p>
        <label>지원 동기 (50~300자)<textarea name="motivation" required minLength={50} maxLength={300} rows={4}/></label>
        <label>{isPlace?'체험 계획':'콘텐츠 제작 계획'} (50~500자)<textarea name="content_plan" required minLength={50} maxLength={500} rows={5} placeholder={isPlace?'방문 시 확인하고 싶은 서비스·체험 내용':campaign.channel==='인스타그램'?'촬영 콘셉트, 게시물·릴스 콘텐츠 계획':'방문 후기 및 블로그 콘텐츠 구성 계획'}/></label>
        <label>방문 희망 일시 1순위 (한국 시간)<input type="datetime-local" name="visit1" required min={localVisitInput(campaign.visitStartsAt)||undefined} max={localVisitInput(campaign.visitEndsAt)||undefined}/></label>
        <label>방문 희망 일시 2순위 (선택)<input type="datetime-local" name="visit2" min={localVisitInput(campaign.visitStartsAt)||undefined} max={localVisitInput(campaign.visitEndsAt)||undefined}/></label>
        <label>방문 희망 일시 3순위 (선택)<input type="datetime-local" name="visit3" min={localVisitInput(campaign.visitStartsAt)||undefined} max={localVisitInput(campaign.visitEndsAt)||undefined}/></label>
        <label>동반 인원 (본인 제외)<select name="companions" defaultValue="0">{Array.from({length:MAX_COMPANIONS+1},(_,n)=><option value={n} key={n}>{n}명</option>)}</select></label>
        <label className="campaign-consent"><input type="checkbox" required name="consent"/>신청자 선정을 위해 이 캠페인 담당자가 닉네임, 채널 주소 및 지원서 내용을 확인하는 데 동의해요.</label>
        <button type="submit">체험 신청하기</button>
      </form></>}
  </CampaignApplication>;
}
