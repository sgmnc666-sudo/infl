import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "../../lib/auth";
import { LoginOptions } from "./providers";
import styles from "./login.module.css";

export const metadata: Metadata = {title: "회원가입 · 로그인 | 인플"};
export const dynamic = "force-dynamic";

function returnPath(value?: string | string[]) {
  if (typeof value !== "string") return "/onboarding";
  try {
    const origin = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const url = new URL(value, origin);
    if (url.origin !== new URL(origin).origin || url.pathname.startsWith("//") || url.pathname.startsWith("/login") || url.pathname.startsWith("/signup") || url.pathname.startsWith("/api/auth")) return "/onboarding";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/onboarding";
  }
}

export default async function Login({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const callbackUrl = returnPath(params.callbackUrl);
  const configured = Boolean(process.env.NEXTAUTH_SECRET && process.env.NEXTAUTH_URL);
  if (configured && await getServerSession(authOptions)) redirect(callbackUrl);
  const enabled = configured ? authOptions.providers.map(provider => provider.id) : [];
  return (
    <main className={styles.main}>
      <div className={styles.box}>
        <h1>인플 회원가입 · 로그인</h1>
        <p className={styles.intro}>처음 이용하면 선택한 계정으로 가입됩니다. 기존 회원은 가입할 때 사용한 계정으로 로그인하세요.</p>
        <LoginOptions enabled={enabled} callbackUrl={callbackUrl} error={typeof params.error === "string" ? params.error : undefined} />
        <p className={styles.note}>인스타그램 로그인은 크리에이터·비즈니스 계정에서 이용할 수 있어요.</p>
        <Link className={styles.home} href="/">캠페인 둘러보기</Link>
      </div>
    </main>
  );
}
