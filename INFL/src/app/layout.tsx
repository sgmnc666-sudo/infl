import "./globals.css";
import "@/components/discovery.css";
import "@/components/campaign.css";
import SiteFrame from "@/components/SiteFrame";
import type { Metadata } from "next";
export const metadata:Metadata={title:"인플 INFL | 오늘의 체험",description:"내 취향에 맞는 동네 맛집과 카페, 바 체험 캠페인을 발견하세요."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ko"><body><SiteFrame>{children}</SiteFrame></body></html>}
