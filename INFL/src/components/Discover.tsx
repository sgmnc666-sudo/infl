"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {useHomeNavigation} from "./SiteFrame";
import {shortcuts,homePath} from "@/lib/navigation";
import {Bookmark, ChevronDown, Compass, Instagram, SlidersHorizontal, X} from "lucide-react";

import type {Campaign} from "@/lib/campaigns";
import CampaignSummary from "./CampaignSummary";
import PromotionRail from "./PromotionRail";
import "./discovery.css";

const categories=["전체","맛집","카페·디저트","술집·바","뷰티","라이프"];
export default function Discover({campaigns,unavailable=false}:{campaigns:Campaign[];unavailable?:boolean}){
 const {query,setQuery,intent}=useHomeNavigation();
 const [category,setCategory]=useState("전체"),[region,setRegion]=useState("전체 지역"),[channel,setChannel]=useState("전체 채널"),[sort,setSort]=useState("추천순");
 const [saved,setSaved]=useState<string[]>([]),[savedOnly,setSavedOnly]=useState(false),[filters,setFilters]=useState(false),[detail,setDetail]=useState("");
 useEffect(()=>{
   try{const value=JSON.parse(localStorage.getItem("infl-saved")||"[]");if(Array.isArray(value))setSaved(value)}catch{}

 },[]);
 useEffect(()=>{if(!detail)return;const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setDetail("")};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[detail]);
 function navigate(action:string){

   if(["invite","guide","benefits"].includes(action)){setDetail(action);return}
   setSavedOnly(action==="saved");setCategory(categories.includes(action)?action:"전체");setFilters(action==="region");setQuery("");setChannel("전체 채널");setRegion("전체 지역");
   document.getElementById("explore")?.scrollIntoView({behavior:"smooth"});
 }
 useEffect(()=>{
   if(!intent)return;
   if(intent.action==="search"){
     setDetail("");setQuery(intent.query);
     document.getElementById("explore")?.scrollIntoView({behavior:"smooth"});
   } else { setDetail("");navigate(intent.action); }
 },[intent]);
 function toggle(id:string){const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];setSaved(next);try{localStorage.setItem("infl-saved",JSON.stringify(next))}catch{}}
 const filtered=campaigns.filter(c=>(!savedOnly||saved.includes(c.id))&&(category==="전체"||category===c.category)&&(region==="전체 지역"||region===c.region)&&(channel==="전체 채널"||channel===c.channel)&&[c.title,c.area,c.category,c.region,c.benefit,c.channel].join(" ").includes(query.trim()));
 if(sort==="모집 인원순")filtered.sort((a,b)=>b.capacity-a.capacity);
 const item=campaigns.find(c=>c.id===detail);
 return <>
 <main><PromotionRail navigate={navigate} />
 <div className="bound"><nav className="quick" aria-label="바로가기">{shortcuts.map(([icon,label,action])=>{const child=<><img width={342} height={342} src={"/menu-icons/"+icon+".webp"} alt=""/><span>{label}</span></>;return homePath(action)?<Link key={icon} href={homePath(action)!}>{child}</Link>:<button key={icon} onClick={()=>navigate(action)}>{child}</button>})}</nav>
 <section id="explore"><h1>{savedOnly?"찜한 캠페인":<>지금 <em>모집 중인</em> 캠페인</>}</h1><div className="filterline"><div className="pills">{categories.map(c=><button key={c} className={category===c?"chosen":""} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div><button className="filtertoggle" aria-expanded={filters} onClick={()=>setFilters(!filters)}><SlidersHorizontal size={14}/> 상세 필터</button></div>
 {filters&&<div className="filterbox"><label>지역 <select value={region} onChange={e=>setRegion(e.target.value)}>{["전체 지역",...new Set(campaigns.map(c=>c.region))].map(x=><option key={x}>{x}</option>)}</select></label><label>활동 채널 <select value={channel} onChange={e=>setChannel(e.target.value)}>{["전체 채널","인스타그램","블로그","플레이스"].map(x=><option key={x}>{x}</option>)}</select></label></div>}
 {unavailable&&<p role="status">캠페인 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>}
 <div className="results"><span>캠페인 <b>{filtered.length}</b></span><label>정렬 <select value={sort} onChange={e=>setSort(e.target.value)}><option>추천순</option><option>모집 인원순</option></select><ChevronDown size={14}/></label></div>
 <div className="catalog">{filtered.map(c=><article key={c.id}><div className="thumb"><button className="pic" onClick={()=>setDetail(c.id)} aria-label={c.title+" 상세 보기"}><img src={c.image} alt={c.title+" 체험 이미지"}/></button><span aria-label={c.channel} className={"social "+(c.channel==="인스타그램"?"insta":"naver")}>{c.channel==="인스타그램"?<Instagram size={16}/>:"N"}</span><button className="heart" aria-pressed={saved.includes(c.id)} aria-label={c.title+" 찜하기"} onClick={()=>toggle(c.id)}><Bookmark size={16} fill={saved.includes(c.id)?"currentColor":"none"}/></button></div><button className="productname" onClick={()=>setDetail(c.id)}>[{c.area}] {c.title}</button><p>{c.benefit}</p><div className="facts"><b>{c.channel}</b><span>모집 {c.capacity}명{c.applicants!==undefined?" · 신청 "+c.applicants+"명":""}</span></div></article>)}</div>
 {!filtered.length&&<div className="empty"><Compass/><h3>{savedOnly?"조건에 맞는 찜한 캠페인이 없어요":"조건에 맞는 캠페인이 없어요"}</h3><button onClick={()=>navigate("all")}>전체 캠페인 보기</button></div>}</section></div></main>
 {detail&&<div className="backdrop" onClick={()=>setDetail("")}><dialog open className="detail" aria-label={item?.title||"인플 안내"} onClick={e=>e.stopPropagation()}><button className="close" autoFocus onClick={()=>setDetail("")} aria-label="닫기"><X/></button>{item?<><CampaignSummary campaign={item}/><div className="campaign-dialog-action"><Link className="apply" href={"/apply/"+item.id}>체험 신청하기</Link></div></>:<div className="infodialog"><h2>{detail==="invite"?"인플 1기 크리에이터 모집":detail==="guide"?"체험단 이용 안내":"캠페인 체험 혜택"}</h2><p>{detail==="invite"?"맛집과 카페를 즐기며 인스타그램이나 블로그에 경험을 나눌 분을 초대합니다. 관심 있는 캠페인을 열어 활동 조건을 확인해 보세요.":detail==="guide"?"캠페인을 선택하고 활동 채널로 신청하세요. 선정 후 내 활동에서 방문 일정을 조율하고 작성한 리뷰를 제출할 수 있어요.":"캠페인 카드에서 제공 메뉴와 제품을 확인하세요. 상세 화면에는 체험 혜택, 활동 채널, 모집 인원이 함께 표시됩니다."}</p><button className="apply" onClick={()=>{setDetail("");navigate("all")}}>캠페인 둘러보기</button></div>}</dialog></div>}</>
}
