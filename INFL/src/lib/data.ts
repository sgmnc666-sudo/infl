import { neon } from '@neondatabase/serverless';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';

export const labels = {
  pending: '선정 대기', selected: '선정 완료', requested: '일정 확인 중',
  confirmed: '예약 확정', visited: '방문 완료', submitted: '리뷰 검수 중',
  revision: '리뷰 보완 요청', complete: '검수 완료',
} as const;
export type Status = keyof typeof labels;
export type Entry = {
  id: string; campaign_id: string; nickname: string; channel_url: string;
  status: Status; visit_at: string | null; review_url: string | null;
  review_note: string | null; created_at: string;
};
export async function requireMember(path: string) {
  const loginUrl = '/login?callbackUrl=' + encodeURIComponent(path);
  if (!process.env.NEXTAUTH_SECRET) redirect(loginUrl);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect(loginUrl);
  return session.user;
}
export function database() {
  return process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
}
export async function readData<T>(load: () => Promise<T>) {
  try { return await load(); } catch { return null; }
}
export function allowedChannel(value: FormDataEntryValue | null) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    const hosts = ['www.instagram.com','instagram.com','blog.naver.com','m.blog.naver.com'];
    return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      hosts.includes(url.hostname) && url.pathname.split('/').some(Boolean) ? url.href : null;
  } catch { return null; }
}
export const messages: Record<string,string> = {
  sent:'신청서를 접수했어요.', duplicate:'이미 신청한 캠페인이에요.',
  closed:'이 캠페인은 현재 신청을 받지 않아요.', invalid:'입력 내용을 다시 확인해 주세요.',
  unavailable:'현재 접수 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.',
  changed:'상태가 변경되었거나 처리 가능한 자리가 없어요. 최신 상태를 확인해 주세요.',
  updated:'저장했어요.',
};
export function koreanDate(value: string) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone:'Asia/Seoul', dateStyle:'medium', timeStyle:'short' }).format(new Date(value));
}
