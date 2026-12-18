"use client";
import {createContext, useContext, useEffect, useState, type ReactNode} from "react";
import Link from "next/link";
import {usePathname, useRouter} from "next/navigation";
import {getSession} from "next-auth/react";
import {Bookmark, Compass, House, Menu, Search, UserRound} from "lucide-react";
import {developmentPreview} from "@/lib/development";
import {homePath, shortcuts} from "@/lib/navigation";

type HomeIntent = {action:string; query:string};
const HomeContext = createContext<{
  query:string; setQuery:(value:string)=>void; intent:HomeIntent|null;
}>({query:"",setQuery:()=>{},intent:null});
export const useHomeNavigation = () => useContext(HomeContext);

export default function SiteFrame({children}:{children:ReactNode}) {
  const pathname=usePathname();
  const router=useRouter();
  const [menu,setMenu]=useState(false), [user,setUser]=useState("");
  const [query,setQuery]=useState(""), [intent,setIntent]=useState<HomeIntent|null>(null);
  useEffect(()=>{getSession().then(s=>setUser(s?.user ? s.user.name || "회원" : "")).catch(()=>{});},[]);
  useEffect(()=>{setMenu(false);if(pathname!=="/"){setQuery("");setIntent(null);}},[pathname]);
  function go(action:string){
    setMenu(false);
    setIntent({action,query});
    if(pathname!=="/")router.push("/");
  }
  function actionLink(action:string,label:string){
    const href=homePath(action);
    return href?<Link href={href} className={pathname===href?"active":undefined} onClick={()=>setMenu(false)}>{label}</Link>
      :<button onClick={()=>go(action)}>{label}</button>;
  }
  return <HomeContext.Provider value={{query,setQuery,intent}}><div className="discover site-frame"><header>
 <div className="noticebar"><div className="bound"><button onClick={()=>go("invite")}><strong>공지사항</strong> 인플 1기 크리에이터 모집 안내</button><span className="notice-actions">{developmentPreview&&<Link href="/manage">관리자</Link>}{user&&<Link href="/logout">로그아웃</Link>}<button onClick={()=>go("guide")}>이용 안내</button></span></div></div>
 <div className="mast bound"><Link className="brand" href="/">INFL</Link><form className="find" onSubmit={e=>{e.preventDefault();go("search")}}><input aria-label="캠페인 검색" placeholder="지역, 매장, 캠페인을 검색하세요" value={query} onChange={e=>setQuery(e.target.value)}/><button aria-label="검색"><Search size={20}/></button></form><Link className="account" href={user?"/onboarding":"/signup"}><UserRound size={16}/>{user||"회원가입 · 로그인"}</Link></div>
 <div className="navline"><nav className="bound"><button aria-label="전체 메뉴" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu size={19}/></button><Link href="/" className={pathname === "/" ? "active" : undefined}>홈</Link>{actionLink("all","캠페인")}{actionLink("region","지역")}{actionLink("activity","내 활동")}{actionLink("benefits","체험 혜택")}<i/>{actionLink("saved","찜한 캠페인")}{actionLink("invite","1기 모집")}{actionLink("manage","파트너·운영")}</nav></div>
 {menu&&<div className="bound dropdown">{shortcuts.map(([icon,label,action])=><span key={icon}>{actionLink(action,label)}</span>)}</div>}</header>{children} <footer><div className="bound"><strong>INFL</strong> 인플 크리에이터 커뮤니티 <small>시안용 캠페인</small></div></footer>
 <div className="bottomnav"><Link href="/"><House/>홈</Link><button onClick={()=>go("all")}><Compass/>캠페인</button><button onClick={()=>go("saved")}><Bookmark/>찜한 캠페인</button><Link href="/activity"><UserRound/>내 활동</Link></div>
</div></HomeContext.Provider>;
}
