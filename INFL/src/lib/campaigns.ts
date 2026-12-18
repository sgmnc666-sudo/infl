export type Campaign = {
  id:string;title:string;area:string;region:string;category:string;channel:string;
  benefit:string;capacity:number;image:string;copy:string;
  address?:string;hours?:string;mission?:string;startsAt?:string;closesAt?:string;
  selectionAt?:string;visitStartsAt?:string;visitEndsAt?:string;reviewDueAt?:string;
  applicants?:number;placeURL?:string;
};
export const campaigns:Campaign[] = [
 {id:"bar",title:"야화 혼술바",area:"구로디지털단지",region:"구로",category:"술집·바",channel:"인스타그램",benefit:"시그니처 칵테일 2잔 제공",capacity:5,image:"/images/cocktail.webp",copy:"은은한 조명 아래, 바텐더가 건네는 시그니처 칵테일을 만나보세요."},
 {id:"cake",title:"디저트 카페",area:"성수",region:"성동",category:"카페·디저트",channel:"블로그",benefit:"딸기 케이크 1조각 + 음료 1잔",capacity:4,image:"/images/cake.webp",copy:"제철 딸기와 부드러운 생크림이 어우러진 오후의 디저트 타임."},
 {id:"coffee",title:"온정 카페",area:"망원",region:"마포",category:"카페·디저트",channel:"인스타그램",benefit:"시그니처 라테 2잔 제공",capacity:6,image:"/images/coffee.webp",copy:"고소한 에스프레소와 다정한 분위기가 있는 동네 카페입니다."},
 {id:"brunch",title:"연남 손칼국수",area:"연남",region:"마포",category:"맛집",channel:"블로그",benefit:"칼국수 2인 식사권 제공",capacity:3,image:"/images/noodles.webp",copy:"느긋한 주말에 어울리는 연남동의 따뜻한 칼국수 한 그릇을 경험하세요."},
 {id:"yakgwa",title:"서촌 다과점",area:"서촌",region:"종로",category:"카페·디저트",channel:"블로그",benefit:"수제 약과와 전통차 세트",capacity:4,image:"/images/yakgwa.webp",copy:"서촌에서 정성껏 만든 다과를 맛보세요."},
 {id:"tart",title:"베리 아틀리에",area:"성수",region:"성동",category:"카페·디저트",channel:"인스타그램",benefit:"베리 타르트와 아메리카노",capacity:4,image:"/images/tart.webp",copy:"산뜻한 베리를 곁들인 디저트 한 접시를 만나보세요."},
 {"id": "adapter", "title": "트래블 스튜디오", "area": "성수", "region": "성동", "category": "라이프", "channel": "블로그", "benefit": "여행용 어댑터 체험", "capacity": 8, "image": "/images/adapter.webp", "copy": "여행용 어댑터 체험 캠페인입니다."},
 {"id": "chocolate", "title": "아티산 초콜릿", "area": "연남", "region": "마포", "category": "카페·디저트", "channel": "블로그", "benefit": "초콜릿 컬렉션 시식", "capacity": 9, "image": "/images/chocolate.webp", "copy": "초콜릿 컬렉션 시식 캠페인입니다."},
 {"id": "soap", "title": "제로웨이스트 숍", "area": "신림", "region": "관악", "category": "라이프", "channel": "블로그", "benefit": "고체 세정제 체험", "capacity": 10, "image": "/images/soap.webp", "copy": "고체 세정제 체험 캠페인입니다."},
 {"id": "laundry", "title": "런드리 스튜디오", "area": "성수", "region": "성동", "category": "라이프", "channel": "블로그", "benefit": "캡슐 세제 체험", "capacity": 11, "image": "/images/laundry.webp", "copy": "캡슐 세제 체험 캠페인입니다."},
 {id:"beauty",title:"로지 바디케어",area:"성수",region:"성동",category:"뷰티",channel:"인스타그램",benefit:"바디케어 제품 체험",capacity:5,image:"/images/beauty.webp",copy:"향과 질감을 직접 경험하는 쇼룸 캠페인입니다."},
 {id:"berry",title:"베리 테이스팅룸",area:"망원",region:"마포",category:"술집·바",channel:"블로그",benefit:"복분자 시음 페어링",capacity:3,image:"/images/berry.webp",copy:"복분자의 풍미를 살린 시음 페어링을 경험하세요."}
];
