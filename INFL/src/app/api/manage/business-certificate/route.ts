import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isMemberAdmin } from '@/lib/member-directory';
import { getCertificate } from '@/lib/member-profiles';
import { certificateType } from '@/lib/member-validation';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
export async function GET(request:Request) {
  const session=process.env.NEXTAUTH_SECRET?await getServerSession(authOptions):null;
  if(!session?.user?.id||!isMemberAdmin(session.user.id)) return new Response(null,{status:404,headers});
  const params=new URL(request.url).searchParams, subject=params.get('subject'), rev=params.get('revision');
  if(!subject||subject.length>512||!rev||!/^\d+$/.test(rev)||!Number.isSafeInteger(Number(rev)))
    return new Response(null,{status:400,headers});
  try {
    const cert=await getCertificate(subject,Number(rev));
    if(!cert) return new Response(null,{status:404,headers});
    const bytes=new Uint8Array(Buffer.from(cert.certificate_base64,'base64'));
    const type=certificateType(bytes);
    if(!type||type!==cert.certificate_type) return new Response(null,{status:404,headers});
    return new Response(bytes.buffer,{headers:{...headers,'Content-Type':type,
      'Content-Disposition':'attachment; filename="business-certificate.'+(type==='image/png'?'png':'jpg')+'"' }});
  } catch {return new Response(null,{status:503,headers});}
}
