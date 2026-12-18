"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

const promotions=[
 {image:"shield",title:["신청부터 리뷰까지","내 활동 한눈에 보기"],text:"참여 중인 체험 일정을 확인하세요.",action:"activity"},
 {image:"coin",title:["내 취향에 맞는","체험 혜택 찾기"],text:"캠페인별 제공 메뉴와 혜택을 확인하세요.",action:"all"},
 {image:"rocket",title:["인플의 첫 시작을 함께할","1기 크리에이터 모집"],text:"맛집과 카페를 즐기는 분을 초대합니다.",action:"invite"},
 {image:"map",title:["오늘은 어디로 갈까?","우리 동네 체험 캠페인"],text:"지역별로 방문할 공간을 찾아보세요.",action:"region"},
 {image:"shop",title:["함께 만드는 체험","파트너 캠페인 관리"],text:"신청자 선정과 리뷰 검수를 진행하세요.",action:"manage"}
];

const wrap = (position: number) => (position % promotions.length + promotions.length) % promotions.length;

export default function PromotionRail({ navigate }: { navigate: (action: string) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const [center, setCenter] = useState(2);
  const [radius, setRadius] = useState(5);

  function stopHover() {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  }

  function advance(direction: number) {
    const rail = track.current;
    const card = rail?.querySelector<HTMLElement>(".slide");
    if (!rail || !card || animation.current || promotions.length < 2) return;
    const distance = card.getBoundingClientRect().width + parseFloat(getComputedStyle(rail).columnGap);
    const commit = () => setCenter(previous => wrap(previous + direction));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      commit();
      return;
    }
    const movement = rail.animate([
      { transform: "translateX(0)" },
      { transform: `translateX(${-direction * distance}px)` }
    ], { duration: 460, easing: "cubic-bezier(.22,.68,.18,1)", fill: "forwards" });
    animation.current = movement;
    movement.onfinish = () => {
      flushSync(commit);
      movement.cancel();
      animation.current = null;
    };
  }

  useEffect(() => {
    const rail = track.current;
    if (!rail) return;
    const observer = new ResizeObserver(() => {
      const width = rail.firstElementChild?.getBoundingClientRect().width;
      if (width) setRadius(Math.max(2, Math.ceil(rail.clientWidth / (2 * width)) + 1));
    });
    observer.observe(rail);
    window.addEventListener("blur", stopHover);
    document.addEventListener("visibilitychange", stopHover);
    return () => {
      observer.disconnect();
      stopHover();
      animation.current?.cancel();
      window.removeEventListener("blur", stopHover);
      document.removeEventListener("visibilitychange", stopHover);
    };
  }, []);

  if (!promotions.length) return null;
  return <section className="promo" aria-label="추천 배너" onPointerLeave={stopHover}
    onPointerMove={event => {
      if (event.pointerType !== "mouse") return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left + bounds.width * .75) return stopHover();
      if (timer.current === null) {
        advance(1);
        timer.current = setInterval(() => advance(1), 1450);
      }
    }}
    onKeyDown={event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        advance(event.key === "ArrowRight" ? 1 : -1);
      }
    }}
    onTouchStart={event => {
      const point = event.touches[0];
      touch.current = { x: point.clientX, y: point.clientY };
      suppressClick.current = false;
    }}
    onTouchCancel={() => { touch.current = null; }}
    onTouchEnd={event => {
      if (!touch.current) return;
      const dx = event.changedTouches[0].clientX - touch.current.x;
      const dy = event.changedTouches[0].clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
        suppressClick.current = true;
        advance(dx < 0 ? 1 : -1);
      }
    }}
    onPointerDown={event => { if (event.pointerType === "mouse") suppressClick.current = false; }}
    onClickCapture={event => {
      if (suppressClick.current) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }
    }}>
    <div className="promorail" ref={track}>
      {Array.from({ length: radius * 2 + 1 }, (_, index) => {
        const offset = index - radius;
        const promotion = promotions[wrap(center + offset)];
        const props = {
          className: "slide " + promotion.image,
          tabIndex: offset === 0 ? 0 : -1,
          "aria-hidden": offset !== 0 || undefined
        };
        const content = <><img src={`/images/${promotion.image}.webp`} alt="" />
          <div className="promotext"><h2>{promotion.title[0]}<br />{promotion.title[1]}</h2><p>{promotion.text}</p></div></>;
        const href = promotion.action === "activity" ? "/activity" : promotion.action === "manage" ? "/manage" : null;
        return href ? <Link key={offset} {...props} href={href}>{content}</Link>
          : <button key={offset} {...props} onClick={() => navigate(promotion.action)}>{content}</button>;
      })}
    </div>
  </section>;
}
