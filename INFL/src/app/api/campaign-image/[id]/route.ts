import {getServerSession} from 'next-auth';
import {authOptions} from '@/lib/auth';
import {database} from '@/lib/data';
import {isMemberAdmin} from '@/lib/member-directory';
import {getProfile} from '@/lib/member-profiles';
import {canOperate} from '@/lib/member-validation';
import {campaignIdPattern,campaignImageType} from '@/lib/campaign-editor-validation';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!campaignIdPattern.test(id))return new Response(null,{status:404,headers});
  const db=database();if(!db)return new Response(null,{status:503,headers});
  try{
    const rows=await db`SELECT owner_subject,review_status,image_type,image_base64,(starts_at<=now()) AS started FROM infl_campaign_details WHERE campaign_id=${id}`;
    const row=rows[0];if(!row)return new Response(null,{status:404,headers});
    if(row.review_status!=='approved'||!row.started){
      const session=process.env.NEXTAUTH_SECRET?await getServerSession(authOptions):null;
      const subject=session?.user?.id;
      if(!subject||(!isMemberAdmin(subject)&&(subject!==row.owner_subject||!canOperate(await getProfile(subject),false))))
        return new Response(null,{status:404,headers});
    }
    const bytes=new Uint8Array(Buffer.from(row.image_base64,'base64')),type=campaignImageType(bytes);
    if(!type||type!==row.image_type)return new Response(null,{status:404,headers});
    return new Response(bytes.buffer,{headers:{...headers,'Content-Type':type}});
  }catch{return new Response(null,{status:503,headers});}
}
