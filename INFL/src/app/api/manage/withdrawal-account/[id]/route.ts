import {getServerSession} from 'next-auth';
import {authOptions} from '@/lib/auth';
import {isMemberAdmin} from '@/lib/member-directory';
import {revealAccount} from '@/lib/withdrawals';
import {withdrawalIdPattern} from '@/lib/withdrawal-validation';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Content-Type':'text/plain; charset=utf-8'};
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;if(!withdrawalIdPattern.test(id))return new Response(null,{status:404,headers});
  try{
    const session=process.env.NEXTAUTH_SECRET?await getServerSession(authOptions):null,actor=session?.user?.id;
    if(!actor||!isMemberAdmin(actor))return new Response(null,{status:404,headers});
    const row=await revealAccount(id,actor);if(!row)return new Response(null,{status:404,headers});
    return new Response('송금 승인 건 계좌 정보 (외부 송금용)\n은행: '+row.bank+'\n계좌번호: '+row.account+'\n예금주: '+row.holder+'\n신청: '+row.amount+'P\n실제 입금액은 운영 정책 확인 후 수동 정산하세요.\n', {headers});
  }catch{return new Response(null,{status:503,headers});}
}
