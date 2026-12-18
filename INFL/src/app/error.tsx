"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="campaign-main">
    <h1 className="text-xl font-bold">페이지를 불러오지 못했어요</h1>
    <button className="mt-5 rounded-lg bg-[var(--accent)] px-4 py-2 text-white" onClick={reset}>다시 시도</button>
  </main>;
}
