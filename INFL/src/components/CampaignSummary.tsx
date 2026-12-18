import type { campaigns } from "@/lib/campaigns";
import "./campaign.css";

export type Campaign = (typeof campaigns)[number];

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
        <dt>모집 인원</dt><dd>{capacity ?? campaign.capacity}명</dd>
      </dl>
    </div>
  </article>;
}
