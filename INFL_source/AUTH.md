# 인플 소셜 로그인 설정

1. 로컬 환경은 `.env.example`을 `.env.local`에 복사합니다. 배포 환경은 서버 비밀 변수에 입력합니다. `NEXTAUTH_URL`은 사용자가 접속할 HTTPS 도메인으로 설정합니다. `NEXTAUTH_SECRET`은 `openssl rand -base64 32`로 생성하고 배포 사이에 동일하게 유지합니다.
2. 아래 각 콘솔에 웹 애플리케이션을 등록합니다. 콜백은 배포 도메인 뒤에 표의 경로를 붙여 등록합니다. 개발과 운영의 도메인은 각각 등록합니다.
3. 각 콘솔의 클라이언트 ID와 시크릿을 환경 변수에 저장하고 서버를 재시작합니다. 사이트는 설정이 끝난 제공자의 버튼을 활성화합니다.
4. 운영 앱과 테스트 계정으로 각각 로그인, 동의 취소, 만료된 인증 코드, 로그아웃과 원래 페이지로의 복귀를 확인합니다.

| 서비스 | 등록할 콜백 경로 | 설정 |
|---|---|---|
| 카카오 | /api/auth/callback/kakao | 카카오 로그인 활성화, REST API 키와 활성화한 클라이언트 시크릿, 닉네임 동의 항목 |
| 네이버 | /api/auth/callback/naver | 네이버 로그인 웹 서비스 환경, 적용 도메인, 닉네임 제공 항목 및 운영 검수 |
| 구글 | /api/auth/callback/google | Google Auth Platform의 웹 애플리케이션 클라이언트와 동의 화면 |
| 인스타그램 | /api/auth/callback/instagram | Meta 앱의 Instagram API with Instagram Login 설정에서 Instagram App ID, Instagram App Secret, OAuth 리디렉션 URI 등록. 크리에이터·비즈니스 계정용 instagram_business_basic 권한과 외부 사용자용 접근 수준·앱 검수 확인 |

NextAuth.js가 OAuth state 검증, 인증 쿠키, JWT 세션을 관리합니다. 인스타그램은 현재의 Instagram Login 엔드포인트를 사용합니다. 소셜 계정별 고유 ID로 회원을 식별하며 다른 제공자의 같은 이메일은 자동 병합하지 않습니다. 일반 인스타그램 계정 사용자는 카카오·네이버·구글 중 하나로 가입할 수 있습니다.

- [NextAuth OAuth 설정](https://next-auth.js.org/configuration/providers/oauth)
- [카카오 개발자 콘솔](https://developers.kakao.com/console/app)
- [네이버 개발자 콘솔](https://developers.naver.com/apps/)
- [Google Auth Platform](https://console.cloud.google.com/auth/clients)
- [Instagram API with Instagram Login](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/)
