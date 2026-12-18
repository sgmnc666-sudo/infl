import Link from "next/link";
import type { ReactNode } from "react";
import CampaignSummary, { type Campaign } from "./CampaignSummary";
import "./discovery.css";

export default function CampaignApplication({ campaign, capacity, children }: {
  campaign: Campaign;
  capacity?: number;
  children: ReactNode;
}) {
  return <div className="campaign-page">
    <main className="campaign-main">
      <nav className="campaign-crumb" aria-label="현재 위치"><Link href="/">홈</Link><span>/</span><Link href="/#explore">캠페인</Link><span>/</span>체험 신청</nav>
      <h1>체험 신청하기</h1>
      <div className="campaign-columns">
        <CampaignSummary campaign={campaign} capacity={capacity} />
        <section className="campaign-form-card"><h2>신청 정보</h2>{children}</section>
      </div>
    </main>
  </div>;
}
