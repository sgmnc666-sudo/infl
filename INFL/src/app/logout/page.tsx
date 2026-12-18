"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { useState } from "react";
import styles from "../login/login.module.css";

export default function Logout() {
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  async function confirmLogout() {
    setPending(true);
    try { await signOut({callbackUrl:"/"}); }
    catch { setPending(false); setFailed(true); }
  }
  return <main className={styles.main}><section className={styles.box}>
    <h1>로그아웃할까요?</h1>
    <div className={styles.options}><button className={styles.confirm} disabled={pending} onClick={confirmLogout}>로그아웃</button></div>
    {failed && <p role="alert" className={styles.message}>잠시 후 다시 시도해 주세요.</p>}
    <Link className={styles.home} href="/activity">내 활동으로 돌아가기</Link>
  </section></main>;
}
