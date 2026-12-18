'use client';
import {useState} from 'react';
import {campaignChannels} from '@/lib/campaign-editor-validation';
import {PLACE_CHANNEL,PLACE_MISSION} from '@/lib/place-validation';
export default function CampaignChannelFields({initialChannel,initialMission,initialPlaceURL}:{initialChannel?:string;initialMission?:string;initialPlaceURL?:string|null}){
  const [channel,setChannel]=useState(initialChannel??campaignChannels[0]);
  const [mission,setMission]=useState(initialMission??'');
  const place=channel===PLACE_CHANNEL;
  return <>
    <label>활동 채널<select name="channel" value={channel} required onChange={e=>setChannel(e.target.value)}>{campaignChannels.map(c=><option key={c}>{c==='플레이스'?'네이버 플레이스':c}</option>)}</select></label>
    {place?<><label>네이버 플레이스 매장 URL<input name="place_url" type="url" required maxLength={2048} defaultValue={initialPlaceURL??''} placeholder="https://map.naver.com/p/entry/place/123456"/></label>
      <p className="member-meta">지도 또는 매장 상세 페이지의 전체 URL을 입력해 주세요. 단축 링크는 지원하지 않습니다.</p>
      <label className="member-check"><input type="checkbox" name="place_policy" required/>공개 리뷰 또는 별점에 혜택을 연계하지 않고 실제 방문·비공개 의견만 요청합니다.</label>
      <p className="member-meta">체험 미션: {PLACE_MISSION}</p>
    </>:<label>체험 미션<textarea required name="mission" maxLength={2000} value={mission} onChange={e=>setMission(e.target.value)}/></label>}
  </>;
}
