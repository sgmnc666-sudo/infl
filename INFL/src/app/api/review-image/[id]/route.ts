import {getServerSession} from 'next-auth';
import {authOptions} from '@/lib/auth';
import {database} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {getProfile} from '@/lib/member-profiles';
import {canOperate,canCreate} from '@/lib/member-validation';
import {applicationIdPattern,parseRevision,reviewImageType} from '@/lib/review-validation';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params,revision=parseRevision(new URL(request.url).searchParams.get('revision'));
  if(!applicationIdPattern.test(id)||revision===null||revision===0)return new Response(null,{status:404,headers});
  try{
    const session=process.env.NEXTAUTH_SECRET?await getServerSession(authOptions):null,subject=session?.user?.id;
    if(!subject)return new Response(null,{status:404,headers});
    const admin=isMemberAdmin(subject),profile=admin?null:await getProfile(subject),creator=canCreate(profile),operator=canOperate(profile,false);
    if(!admin&&!creator&&!operator)return new Response(null,{status:404,headers});
    const db=database();if(!db)return new Response(null,{status:503,headers});
    const rows=await db`SELECT r.image_type,r.image_base64 FROM infl_review_submissions r JOIN infl_applications a ON a.id=r.application_id
      WHERE r.application_id=${id} AND r.revision=${revision} AND r.image_base64 IS NOT NULL
      AND (${admin} OR (${creator} AND a.subject=${subject}) OR (${operator} AND EXISTS(
        SELECT 1 FROM infl_operators o WHERE o.campaign_id=a.campaign_id AND o.subject=${subject})))`;
    const row=rows[0];if(!row)return new Response(null,{status:404,headers});
    const bytes=new Uint8Array(Buffer.from(row.image_base64,'base64')),type=reviewImageType(bytes);
    if(!type||type!==row.image_type)return new Response(null,{status:404,headers});
    return new Response(bytes.buffer,{headers:{...headers,'Content-Type':type}});
  }catch{return new Response(null,{status:503,headers});}
}
