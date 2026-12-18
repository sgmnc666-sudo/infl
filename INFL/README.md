# 인플 캠페인
Next.js 15 App Router, TypeScript, Tailwind CSS로 제작한 PC·모바일 체험단 홈페이지입니다. npm ci 후 npm run dev로 실행합니다. 운영 앱은 npm run build 및 npm start로 실행할 수 있습니다. Sites용 빌드는 npm run worker 후 node scripts/package-worker.mjs로 생성합니다.

## 설계
탐색 필터는 React 로컬 상태로 관리하고 저장함은 현재 브라우저에 유지합니다. 로그인 이후의 조회는 Server Components가 처리하고 신청·선정·리뷰 변경은 Server Actions에서 권한을 확인합니다. 정원 경쟁과 중복 신청 방지는 PostgreSQL 제약 조건과 행 잠금으로 처리합니다. Neon의 HTTP 드라이버를 사용해 서버리스 환경에서 별도 ORM 연결 풀을 운영할 필요를 줄였습니다. NextAuth의 서명된 JWT 세션으로 네 가지 소셜 로그인 경로를 공유합니다.

## 구조
```text
src/
├── app/
│   ├── page.tsx
│   ├── login/
│   ├── api/auth/[...nextauth]/
│   ├── apply/[id]/
│   ├── activity/
│   └── manage/
├── components/Discover.tsx
├── lib/
│   ├── auth.ts
│   ├── campaigns.ts
│   └── data.ts
└── types/
db/schema.sql
public/images/
```

실제 계정 등록은 AUTH.md, 모집 접수와 권한 설정은 db/README.md에 정리했습니다. 예시 카드의 지역·메뉴·정원은 실제 매장 조건을 확인한 후 교체합니다.

## 개발 미리보기
npm run dev는 로그인 없이 관리자·내 활동·신청 화면을 엽니다. 비공개 개발 배포는 NEXT_PUBLIC_INFL_PREVIEW=1 npm run worker로 빌드합니다. 변경한 예시 신청 내역은 현재 브라우저에 저장됩니다. 실서비스는 해당 변수를 제거하고 다시 빌드하면 NextAuth 인증과 운영 DB 경로를 사용합니다.

## 통합 검증 (Node.js 24, Python 3)
- `npm ci` 후 `npm run verify`: 단위 테스트, 인메모리 PostgreSQL/SQLite 통합 테스트, Next.js 전체 빌드, 로컬 HTTP 스모크 테스트.
- 개별 명령: `npm run test`, `npm run typecheck`, `npm run build`, `npm run smoke`.
- PGlite는 테스트 전용 의존성이며 운영 Neon 또는 D1 접속이 필요하지 않습니다. OAuth 세션/서비스 바인딩은 테스트 어댑터로 대체합니다.
- `npm start`는 standalone 빌드에 정적 파일과 public 디렉터리를 복사한 뒤 서버를 실행합니다. PORT/HOSTNAME 환경변수 또는 --port/--hostname 옵션을 사용할 수 있습니다.
- 운영 계정/운영 DB/실제 송금 없이 검증합니다. 실서비스 배포 전 체크리스트는 [8단계 통합 검증 일지](docs/INTEGRATION-VERIFICATION.md)를 참고하세요.
