import type { campaigns } from "@/lib/campaigns";

export default function ManageCardHeader({campaign, fallback}: {
  campaign?: (typeof campaigns)[number];
  fallback: string;
}) {
  return <div className="manage-card-head">
    {campaign && <img src={campaign.image} alt="" />}
    <div>{campaign && <p>{campaign.area} · {campaign.category}</p>}
      <h2>{campaign?.title ?? fallback}</h2>
    </div>
  </div>;
}
