"use client";
import { useEffect, useState, type FormEvent } from "react";
import ManageCardHeader from "@/app/manage/ManageCardHeader";
import Link from "next/link";
import { campaigns } from "@/lib/campaigns";
import "@/app/activity/panel.css";

type Status = "선정 대기" | "선정 완료" | "리뷰 검수 중" | "검수 완료" | "보완 요청";
type Entry = {id:string; campaign:string; name:string; status:Status; mine?:boolean};
const key = "infl-development-applications-v1";
const initial:Entry[] = [
  {id:"sample-1", campaign:"bar", name:"구디맛집탐방", status:"선정 대기"},
  {id:"sample-2", campaign:"cake", name:"디저트노트", status:"리뷰 검수 중"},
];
function loadEntries():Entry[] {
  try {
    const value=JSON.parse(localStorage.getItem(key) || "null");
    if(Array.isArray(value) && value.every(row=>row && typeof row.id==="string" && typeof row.status==="string")) return value;
  } catch {}
  return initial;
}
export default function DevelopmentPanel({view,campaignId}:{view:"manage"|"activity"|"apply";campaignId?:string}) {
  const [rows,setRows]=useState<Entry[]>(initial);
  const [ready,setReady]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const reload=()=>setRows(loadEntries());
    reload();setReady(true);
    window.addEventListener("storage",reload);
    return ()=>window.removeEventListener("storage",reload);
  },[]);
  function save(next:Entry[],notice:string){
    try{localStorage.setItem(key,JSON.stringify(next));setRows(next);setMessage(notice)}
    catch{setMessage("이 브라우저에 테스트 결과를 저장할 수 없어요.")}
  }
  function change(id:string,status:Status){
    save(loadEntries().map(row=>row.id===id?{...row,status}:row),status+" 처리했어요.");
  }
  const campaign=campaigns.find(item=>item.id===campaignId);
  const mine=rows.filter(row=>row.mine);
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!campaign)return;
    const current=loadEntries();
    if(current.some(row=>row.mine&&row.campaign===campaign.id)){setRows(current);return}
    const name=String(new FormData(e.currentTarget).get("nickname")||"").trim();
    if(!name){setMessage("테스트 닉네임을 입력해 주세요.");return}
    save([...current,{id:crypto.randomUUID(),campaign:campaign.id,name,status:"선정 대기",mine:true}],"테스트 신청을 저장했어요.");
  }
  if (view==="apply") return <>
    <p className="campaign-note">개발 모드 · 테스트 신청은 이 브라우저에 저장돼요.</p>
    <p className="campaign-status" role="status">{message}</p>
    {mine.some(row=>row.campaign===campaignId)?<Link className="campaign-cta" href="/activity">내 신청 확인하기</Link>:<form className="campaign-form" onSubmit={submit}><label>테스트 닉네임<input name="nickname" defaultValue="테스트 크리에이터" required maxLength={40}/></label><button disabled={!ready}>테스트 신청하기</button></form>}
  </>;
  if (view === "manage") return <>
    <p className="manage-notice">개발 모드 · 테스트 결과는 이 브라우저에 저장돼요.</p>
    <p className="manage-status" role="status">{message}</p>
    <section aria-label="캠페인 신청자 목록" className="manage-list">
      {rows.length === 0 && <p className="member-card">접수된 신청이 없어요.</p>}
      {rows.map(row => <article key={row.id} className="member-card">
        <ManageCardHeader campaign={campaigns.find(item => item.id === row.campaign)} fallback={row.campaign} />
        <div className="manage-person"><div><span>신청자</span><strong>{row.name}</strong></div><span className="manage-tag">{row.status}</span></div>
        {row.status === "선정 대기" && <button className="manage-action" disabled={!ready} onClick={() => change(row.id, "선정 완료")}>참여자 선정</button>}
        {row.status === "리뷰 검수 중" && <div className="manage-actions">
          <button className="manage-action" disabled={!ready} onClick={() => change(row.id, "검수 완료")}>리뷰 승인</button>
          <button className="manage-action secondary" disabled={!ready} onClick={() => change(row.id, "보완 요청")}>보완 요청</button>
        </div>}
      </article>)}
    </section>
  </>;
  return <main className="member-shell campaign-main">
    <nav className="campaign-crumb" aria-label="현재 위치"><Link href="/">홈</Link><span>/</span>내 활동</nav>
    <h1>내 활동</h1>
    <p className="member-notice">개발 모드 · 테스트 결과는 현재 브라우저에 저장됩니다.</p>
    <p role="status" aria-live="polite">{message}</p>
    {view==="activity"&&!mine.length&&<section className="member-card">아직 테스트 신청이 없어요. <Link href="/" className="member-link">캠페인 찾기</Link></section>}
    {mine.map(row=><article className="member-card" key={row.id}><ManageCardHeader campaign={campaigns.find(c=>c.id===row.campaign)} fallback={row.campaign}/><span className="member-tag">{row.status}</span><p>{row.name}</p>
      <div className="member-form">{view==="activity"&&(row.status==="선정 완료"||row.status==="보완 요청")&&<button disabled={!ready} onClick={()=>change(row.id,"리뷰 검수 중")}>테스트 리뷰 제출</button>}</div></article>)}
  </main>
}
