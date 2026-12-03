import Link from 'next/link';
import { messages } from '@/lib/data';
import './panel.css';

export function Panel({title, children, message}: {title:string; children:React.ReactNode; message?:string}) {
  return <main className="member-shell campaign-main">
    <nav className="campaign-crumb" aria-label="현재 위치"><Link href="/">홈</Link><span>/</span>내 활동</nav>
    <h1>{title}</h1>{message && Object.hasOwn(messages,message) && <p role="status" className="member-notice">{messages[message]}</p>}
    {children}
  </main>;
}
