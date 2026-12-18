import { neon } from '@neondatabase/serverless';
import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { authOptions } from '@/lib/auth';

export const labels = {
  pending: '선정 대기', selected: '선정 완료', requested: '일정 확인 중',
  confirmed: '예약 확정', visited: '방문 완료', submitted: '리뷰 검수 중',
  revision: '리뷰 보완 요청', complete: '검수 완료', not_selected:'미선정', cancelled:'신청 취소',
} as const;
export type Status = keyof typeof labels;
export type Entry = {
  id: string; campaign_id: string; nickname: string; channel_url: string;
  status: Status; visit_at: string | null; review_url: string | null;
  review_note: string | null; created_at: string;
  motivation:string|null; content_plan:string|null; visit_preferences:string[]; companions:number;
  visit_note:string|null; selected_at:string|null;
  review_revision:number; review_resubmit_due_at:string|null; review_has_image:boolean; review_legacy:boolean; review_duplicate:boolean;place_nickname:string|null;feedback_note:string|null;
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
export const messages: Record<string,string> = {
  sent:'신청서를 접수했어요.', duplicate:'이미 신청한 캠페인이에요.',
  closed:'이 캠페인은 현재 신청을 받지 않아요.', invalid:'입력 내용을 다시 확인해 주세요.',
  unavailable:'현재 접수 서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.',
  changed:'상태가 변경되었거나 처리 가능한 자리가 없어요. 최신 상태를 확인해 주세요.',
  updated:'저장했어요.',
  finalized:'선정을 마감하고 남은 신청자를 미선정 처리했어요.',
  cancelled:'신청을 취소했어요.',
  review_sent:'후기를 제출했어요. 검수 결과를 기다려 주세요.',
  review_invalid:'채널별 게시물 또는 방문 증빙, 첨부 파일과 체크리스트를 확인해 주세요.',
  review_closed:'후기 제출 기한이 지났어요.',
  review_approved:'후기 검수를 완료했어요.',
  review_revision:'보완 요청을 보냈어요. 7일 이내 재제출할 수 있어요.',
  review_changed:'이미 처리되었거나 제출본이 변경되었어요. 중복 의심 후기는 관리자 확인이 필요합니다.',
};
export function koreanDate(value: string) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone:'Asia/Seoul', dateStyle:'medium', timeStyle:'short' }).format(new Date(value));
}
