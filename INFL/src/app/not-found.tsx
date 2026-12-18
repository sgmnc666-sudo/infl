import Link from "next/link";

export default function NotFound() {
  return <main className="campaign-main">
    <h1>페이지를 찾을 수 없어요</h1>
    <Link href="/#explore" className="mt-5 inline-block rounded-lg bg-[var(--accent)] px-4 py-2 font-semibold text-white">캠페인 둘러보기</Link>
  </main>;
}
