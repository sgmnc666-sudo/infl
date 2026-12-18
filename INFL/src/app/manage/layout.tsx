import Link from "next/link";
import type { ReactNode } from "react";
import "@/components/discovery.css";
import "@/components/campaign.css";
import "./manage.css";
import "@/app/activity/panel.css";

export default function ManageLayout({children}: {children: ReactNode}) {
  return <div className="campaign-page manage-page">
    <main className="campaign-main">
      <nav className="campaign-crumb" aria-label="현재 위치"><Link href="/">홈</Link><span>/</span><Link href="/manage">관리 센터</Link></nav>
      <h1>관리 센터</h1>
      {children}
    </main>
  </div>;
}
