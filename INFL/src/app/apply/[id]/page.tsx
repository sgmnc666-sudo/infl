import { developmentPreview } from "@/lib/development";
import DevelopmentPanel from "@/components/DevelopmentPanel";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { campaigns } from '@/lib/campaigns';
import { database, readData, requireMember, koreanDate, messages } from '@/lib/data';
import CampaignApplication from "@/components/CampaignApplication";
import { apply } from '@/app/activity/actions';

export const dynamic='force-dynamic';
export default async function ApplyPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{message?:string}>}) {
  const {id}=await params;
  const campaign=campaigns.find(c=>c.id===id);
  if(!campaign) notFound();
  if (developmentPreview) return <CampaignApplication campaign={campaign}><DevelopmentPanel view="apply" campaignId={id}/></CampaignApplication>;
  const user=await requireMember('/apply/'+id);
  const db=database();
  const rows=db && await readData(()=>db`SELECT capacity,closes_at,closes_at>now() AS open,
    EXISTS(SELECT 1 FROM infl_applications a WHERE a.campaign_id=c.id AND a.subject=${user.id}) AS applied
    FROM infl_campaigns c WHERE id=${id}`);
  const item=rows?.[0];
  const message = (await searchParams).message;
  return <CampaignApplication campaign={campaign} capacity={item?.capacity}>
    <p className="campaign-status" role="status">{message && Object.hasOwn(messages, message) && messages[message]}</p>
    {item?.applied?<><p>이미 신청한 캠페인이에요.</p><Link className="campaign-cta" href="/activity">내 신청 보기</Link></>:
      !item?.open?<><p>{rows===null?'현재 신청 접수를 준비하고 있어요.':'현재 신청을 받지 않는 캠페인이에요.'}</p><Link className="campaign-cta" href="/">다른 캠페인 보기</Link></>:
      <><p className="campaign-note">{koreanDate(item.closes_at)} 마감</p>
      <form action={apply.bind(null,id)} className="campaign-form">
        <label>활동 닉네임<input required maxLength={40} name="nickname" autoComplete="nickname" defaultValue={user.name?.slice(0,40)??''}/></label>
        <label>활동 채널 주소<input type="url" inputMode="url" required name="channel" placeholder={campaign.channel==='인스타그램'?'https://www.instagram.com/내계정':'https://blog.naver.com/내블로그'} /></label>
        <p className="campaign-note">{campaign.channel==='인스타그램'?'인스타그램':'네이버 블로그'} 주소를 입력해 주세요.</p>
        <label className="campaign-consent"><input type="checkbox" required name="consent"/>신청자 선정을 위해 이 캠페인 담당자가 닉네임과 활동 채널 주소를 확인하는 데 동의해요.</label>
        <button type="submit">체험 신청하기</button>
      </form></>}
  </CampaignApplication>;
}
