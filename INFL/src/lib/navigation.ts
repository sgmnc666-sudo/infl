export const shortcuts=[
 ["new","전체 모집","all"],["gift","체험 혜택","benefits"],["food","맛집","맛집"],["beauty","뷰티","뷰티"],["life","라이프","라이프"],
 ["list","찜한 캠페인","saved"],["cafe","카페·디저트","카페·디저트"],["map","지역","region"],["activity","내 활동","activity"],
 ["invite","1기 모집","invite"],["help","이용 안내","guide"],["partner","파트너","manage"]
];
export function homePath(action:string){return action==="activity"?"/activity":action==="manage"?"/manage":undefined}
