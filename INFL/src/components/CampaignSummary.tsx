import type { Campaign as CampaignData } from "@/lib/campaigns";
import "./campaign.css";

export type Campaign = CampaignData;
const date=(value:string)=>new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));

export default function CampaignSummary({ campaign, capacity }: { campaign: Campaign; capacity?: number }) {
  return <article className="campaign-summary">
    <img className="campaign-photo" src={campaign.image} alt={campaign.title + " 체험 이미지"} />
    <div className="campaign-info">
      <p className="campaign-location">{campaign.area} · {campaign.category}</p>
      <h2>{campaign.title}</h2>
      <p className="campaign-description">{campaign.copy}</p>
      <dl className="campaign-facts">
        <dt>체험 혜택</dt><dd>{campaign.benefit}</dd>
        <dt>활동 채널</dt><dd>{campaign.channel}</dd>
        {campaign.placeURL&&<><dt>네이버 플레이스</dt><dd><a href={campaign.placeURL} target="_blank" rel="noreferrer">매장 정보 확인 ↗</a></dd></>}
        <dt>모집 인원</dt><dd>{capacity ?? campaign.capacity}명</dd>
        {campaign.address&&<><dt>주소</dt><dd>{campaign.address}</dd></>}
        {campaign.hours&&<><dt>영업시간</dt><dd>{campaign.hours}</dd></>}
        {campaign.startsAt&&campaign.closesAt&&<><dt>신청 기간</dt><dd>{date(campaign.startsAt)} ~ {date(campaign.closesAt)}</dd></>}
        {campaign.selectionAt&&<><dt>선정 발표</dt><dd>{date(campaign.selectionAt)}</dd></>}
        {campaign.visitStartsAt&&campaign.visitEndsAt&&<><dt>방문 기간</dt><dd>{date(campaign.visitStartsAt)} ~ {date(campaign.visitEndsAt)}</dd></>}
        {campaign.reviewDueAt&&<><dt>후기 제출 마감</dt><dd>{date(campaign.reviewDueAt)}</dd></>}
        {campaign.mission&&<><dt>체험 미션</dt><dd style={{whiteSpace:'pre-wrap'}}>{campaign.mission}</dd></>}
      </dl>
    </div>
  </article>;
}
