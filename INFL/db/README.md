# 캠페인 운영 연결

Neon PostgreSQL에 schema.sql을 적용하고 서버 환경 변수 DATABASE_URL에 연결 문자열을 등록합니다. 스키마를 적용한 후에도 예시 캠페인은 접수하지 않습니다. 모집을 시작할 캠페인의 ID, 실제 정원과 마감 일시를 infl_campaigns에 입력해야 접수가 열립니다. 모집 기간은 DB 시각을 기준으로 검사합니다.

운영 담당자의 검증된 NextAuth 회원 ID(provider:providerAccountId)와 담당 캠페인 ID를 infl_operators에 등록합니다. 담당자로 등록된 캠페인의 신청 및 리뷰만 열람·처리할 수 있습니다. 회원 ID 확인은 로그인 후 내 활동에서 가능합니다. 운영 권한 부여와 공고 등록은 DB 관리자가 수행합니다.

신청은 캠페인·회원별 한 번만 저장합니다. 캠페인 단위 행 잠금으로 동시에 선정해도 정원을 넘지 않습니다. 방문 희망 시각은 한국 표준시로 입력합니다. 선정 → 일정 요청 → 예약 확정 → 방문 확인 → 리뷰 제출 → 검수 완료 순서로 진행합니다. 검수 보완 시 보완 이유와 함께 재제출을 엽니다.

## 회원 관리
Sites의 D1 바인딩 DB와 drizzle/ 마이그레이션이 회원 디렉터리를 구성합니다. 캠페인 접수용 PostgreSQL과 독립적으로 동작합니다. NextAuth 로그인 성공 시 제공자별 계정 ID로 등록하거나 갱신합니다. 기존 세션은 다음 인증 확인 시 등록됩니다. 이메일·토큰은 회원 테이블에 저장하지 않습니다.

운영자 계정의 회원 정보 → 내 계정 ID 확인에서 확인한 검증된 회원 ID를 서버 환경 변수 INFL_MEMBER_ADMINS에 설정합니다(복수 계정은 쉼표 구분). 운영 모드에서 해당 계정만 /manage/members 목록 조회 및 메모 수정이 가능합니다. 개발 미리보기에는 가상 회원만 표시됩니다.

## 회원 역할 마이그레이션

배포 전 D1에 `drizzle/0001_member_profiles.sql`을 적용하세요. 기존 회원 및 운영 담당자 데이터는 변경하지 않습니다. 기존 계정은 최초 이용 시 회원 유형 선택이 필요하며 일반 사업자는 최초 승인 후 기존 PostgreSQL 담당 캠페인 지정이 있어야 운영할 수 있습니다. 운영자 환경변수로 지정된 관리자 계정은 별도 사업자 승인 없이 관리자 기능에 접근하지만 기존 캠페인 권한 검사는 그대로 적용됩니다.

## 사업자 캠페인 등록

PostgreSQL에 `db/migrations/0001_campaign_details.sql`을 추가 적용해야 합니다. 기존 수동 등록 캠페인과 모집 데이터는 보존합니다. 상세 적용 방법은 [캠페인 개발 일지](../docs/CAMPAIGN-MANAGEMENT-IMPLEMENTATION.md)를 참고하세요.

## 지원서 및 선정·방문 일정

`db/migrations/0002_application_workflow.sql`은 신규 신청서 컬럼 및 선정 잠금 함수를 추가합니다. 0001 이후 한 번 실행하세요. 테스트 DB에서 `db/tests/application_workflow.sql`로 기능을 검증하고 [3단계 개발 일지](../docs/APPLICATION-WORKFLOW-IMPLEMENTATION.md)를 참고하세요.

## 후기 제출·검수

`db/migrations/0003_review_submissions.sql`을 0002 이후 적용합니다. 기존 URL을 버전 기록으로 이관하며 상태를 보존합니다. [4단계 개발 일지](../docs/REVIEW-IMPLEMENTATION.md) 참고. 테스트 DB에서 `db/tests/review_submissions.sql`을 실행하세요.

## 추천인·포인트

D1 `drizzle/0002_referrals.sql`과 PostgreSQL `db/migrations/0004_points_ledger.sql`을 순서에 맞게 적용합니다. [5단계 개발 일지](../docs/REFERRAL-POINTS-IMPLEMENTATION.md) 및 테스트 DB의 `db/tests/points_ledger.sql` 참고.

## 출금 관리

원장 쓰기를 중단하고 DB 백업 후 PostgreSQL `db/migrations/0005_withdrawals.sql`을 적용합니다. [6단계 개발 일지](../docs/WITHDRAWAL-IMPLEMENTATION.md) 및 격리 테스트 DB의 `db/tests/withdrawal_workflow.sql` 참고. 운영 활성화는 계좌 암호화 키, 환산/정산 정책 및 통합 검증 이후에만 수행합니다.

## 네이버 플레이스 활동 채널
D1 `drizzle/0003_place_profiles.sql`과 PostgreSQL `db/migrations/0006_place_channel.sql`을 적용합니다. 기존 회원·추천코드·활동 기록은 유지합니다. 플레이스 참여는 활성 크리에이터가 MY플레이스 닉네임을 추가 등록하는 방식입니다. 비공개 체험 의견과 실제 본인 영수증만 완료 조건이며, 공개 리뷰 작성·별점·캡처 제출을 조건으로 요구하지 않습니다. [9단계 개발 기록](../docs/PLACE-CHANNEL-IMPLEMENTATION.md)을 참고하세요.
