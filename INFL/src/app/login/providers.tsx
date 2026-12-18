"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import styles from "./login.module.css";

const options = [
  { id: "kakao", label: "카카오톡" },
  { id: "naver", label: "네이버" },
  { id: "google", label: "구글" },
  { id: "instagram", label: "인스타그램" },
];

function Mark({ id }: {id: string}) {
  if (id === "kakao") return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3c-5.6 0-10 3.5-10 7.8 0 2.8 1.9 5.2 4.9 6.6l-1.1 4 4.8-3c.5.1.9.1 1.4.1 5.6 0 10-3.4 10-7.7S17.6 3 12 3Z" fill="currentColor"/></svg>;
  if (id === "instagram") return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#bb3874" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.7" r="1" fill="#bb3874" stroke="none"/></svg>;
  if (id === "google") return <svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285f4" d="M21.8 12.2c0-.7 0-1.4-.2-2.1H12v4h5.5a4.7 4.7 0 0 1-2 3v2.5h3.3c1.9-1.8 3-4.3 3-7.4Z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.8-2.4l-3.3-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H2.9v2.6A10.3 10.3 0 0 0 12 22Z"/><path fill="#fbbc05" d="M6.3 13.9a6 6 0 0 1 0-3.8V7.5H2.9a10 10 0 0 0 0 9Z"/><path fill="#ea4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.8A10.1 10.1 0 0 0 2.9 7.5l3.4 2.6A6 6 0 0 1 12 5.9Z"/></svg>;
  return <b aria-hidden="true">N</b>;
}

function errorMessage(error?: string) {
  if (!error) return "";
  if (error === "AccessDenied") return "로그인 동의를 취소했거나 접근 권한이 없어요. 계정을 확인하고 다시 시도해 주세요.";
  if (error === "Configuration") return "로그인 연결 설정을 확인 중이에요. 잠시 후 다시 이용해 주세요.";
  return "로그인을 마치지 못했어요. 다시 시도하거나 다른 계정으로 계속해 주세요.";
}

export function LoginOptions({ enabled, callbackUrl, error }: { enabled: string[]; callbackUrl: string; error?: string }) {
  const [message, setMessage] = useState(errorMessage(error));
  const [pending, setPending] = useState("");
  async function login(id: string) {
    setMessage("");
    setPending(id);
    try {
      await signIn(id, {callbackUrl});
    } catch {
      setPending("");
      setMessage("로그인 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.");
    }
  }
  return (
    <div className={styles.options}>
      {options.map(({id, label}) => <button key={id} type="button" data-provider={id} disabled={!!pending || !enabled.includes(id)} onClick={() => void login(id)}>
        <Mark id={id}/><span>{pending === id ? "연결 중…" : label + (id === "instagram" ? "으로" : "로") + " 계속하기"}</span>
        {!enabled.includes(id) && <small>준비 중</small>}
      </button>)}
      {message && <p role="alert" className={styles.message}>{message}</p>}
    </div>
  );
}
