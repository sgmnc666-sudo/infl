import Link from "next/link";
import styles from "../login/login.module.css";
export const metadata = { title: "회원가입 | 인플" };
export default function Signup() {
  return <main className={styles.main}><div className={styles.box}>
    <h1>인플 회원가입</h1>
    <p className={styles.intro}>회원 유형을 선택해 주세요.</p>
    <div className="grid gap-3 my-6">
      <Link className="member-cta border rounded-lg px-4 py-3" href="/login?callbackUrl=%2Fonboarding%3Frole%3Dcreator">인플루언서 가입</Link>
      <Link className="member-cta border rounded-lg px-4 py-3" href="/login?callbackUrl=%2Fonboarding%3Frole%3Dbusiness">사업자 가입</Link>
    </div>
    <Link className={styles.home} href="/login">이미 회원이라면 로그인</Link>
  </div></main>;
}
