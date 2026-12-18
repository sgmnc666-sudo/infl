# INFL 개발 점검 — 2026-12-18

기준: 원본 ZIP의 88개 파일. 복구 커밋 1d598e90d5efd33797d294164d736684a55dc14e 에서 87개 파일의 Git blob 해시가 원본과 동일함. 플랫폼 전용 .openai/hosting.json은 별도 파일로 복구하지 않음(원본 ZIP은 보존). main 및 백업 브랜치 수정 없이 개발 브랜치에서 진행.

| 기능 | 소스 점검 결과 | 추가 개발 / 검증 |
|---|---|---|
| 회원·로그인 | NextAuth JWT 및 공급자 4종 설정, D1 회원 등록 코드 존재 | 역할별 가입·사업자 승인 코드 추가. 실제 OAuth, DB 바인딩 검증 필요 |
| 캠페인 탐색 | 예시 캠페인 및 탐색 UI 존재 | DB 기반 등록·수정·관리자 심사 및 공개 기간 제어 코드 추가. 플레이스 분리 및 실 DB 검증 필요 |
| 신청·선정 | PostgreSQL 중복 제약, 선정 정원 잠금, 상태 관리 코드 존재 | 채널별 URL 검증 추가. 지원서, 방문일 범위, 선정 마감 및 미선정 처리 코드 추가. 실제 DB 테스트 필요 |
| 후기 | URL 제출·검수·보완 코드 존재 | 채널별 URL 검증 추가. 이미지/영수증 제출 및 중복 검수 필요 |
| 사업자/관리자 | 담당 캠페인 권한 검사, 회원 조회·메모 코드 존재 | 사업자 승인과 역할 검증 코드 추가. 캠페인 승인 코드 추가. 정지 정책 및 실 DB 검증 필요 |
| 포인트·출금 | 원본에서 거래원장 구현 확인 불가 | 원장, 추천 보상, 출금과 반려 복구 구현 필요 |
| 외부 연동 | OAuth 설정 코드 존재 | 서비스 심사, 실제 키, 이미지 저장 및 운영 DB 필요 |

## 검증
- Node 24에서 `node --test tests/channel-validation.test.mjs`: 15/15 성공.
- 캠페인 신청 및 후기 제출 시 캠페인 채널만 허용; URL 검증은 계정 소유권·리뷰 존재 여부 또는 플랫폼 정책 준수를 입증하지 않음.
- npm ci --offline 실패: youch-core 패키지 캐시 없음. 전체 Next.js 빌드·타입 검사 및 실제 DB/OAuth 연동 미검증.
- 개발 미리보기는 로컬 데이터 기반이므로 운영 설정에서는 반드시 비활성화해야 함.
- GitHub 원본 아카이브 보존. 운영 배포 및 main 병합 미실시.

- 1단계 상세 변경: [MEMBER-ROLE-IMPLEMENTATION.md](MEMBER-ROLE-IMPLEMENTATION.md)

- 2단계 상세 변경: [CAMPAIGN-MANAGEMENT-IMPLEMENTATION.md](CAMPAIGN-MANAGEMENT-IMPLEMENTATION.md)

- 3단계 상세 변경: [APPLICATION-WORKFLOW-IMPLEMENTATION.md](APPLICATION-WORKFLOW-IMPLEMENTATION.md)

- 4단계 상세 변경: [REVIEW-IMPLEMENTATION.md](REVIEW-IMPLEMENTATION.md) — 채널별 게시물/캡처, 기한, 버전 검수, 동일 링크/파일 중복 의심 코드 추가. PostgreSQL 실 DB 검증과 플레이스는 후속 작업.

- 5단계 상세 변경: [REFERRAL-POINTS-IMPLEMENTATION.md](REFERRAL-POINTS-IMPLEMENTATION.md) — 추천 코드·최초 후기 승인 보상·거래 원장·수동 회수 코드 추가. 출금 기능 및 실 DB 검증 필요.

- 6단계 상세 변경: [WITHDRAWAL-IMPLEMENTATION.md](WITHDRAWAL-IMPLEMENTATION.md) — 신청·즉시 차감·암호화 계좌·승인/반려·환급·수동 입금 기록 코드 추가. 기본 비활성, 실제 입금/DB 통합 검증 필요.

- 7단계 상세 변경: [ADMIN-DASHBOARD-IMPLEMENTATION.md](ADMIN-DASHBOARD-IMPLEMENTATION.md) — 관리자 전용 6개 데이터 집계, 전체 캠페인·신청 현황, 처리 화면 탐색. 기존 권한과 운영 소스 보존.

- 8단계: [INTEGRATION-VERIFICATION.md](INTEGRATION-VERIFICATION.md) — 의존성 설치·빌드 오류 수정, PGlite/SQLite 통합 테스트, 비로그인 접근 및 정적 파일 HTTP 검증. 실제 호스팅·OAuth·동시 접속 검증 별도.

- 9단계: [PLACE-CHANNEL-IMPLEMENTATION.md](PLACE-CHANNEL-IMPLEMENTATION.md) — 플레이스 전용 캠페인·프로필·영수증 및 비공개 의견 검수. 운영 DB 미변경.
