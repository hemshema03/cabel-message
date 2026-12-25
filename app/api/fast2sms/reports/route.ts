import {z} from 'zod';
import {authorized} from '@/lib/db';
import {canApplyReport,reportStatus} from '@/lib/fast2sms-reports';

export const maxDuration=60;
export async function POST(req:Request){
 try{
  const db=await authorized();
  const input=z.object({campaignId:z.string().uuid(),ids:z.array(z.string().uuid()).max(50)}).parse(await req.json());
  const key=process.env.FAST2SMS_API_KEY?.trim();
  if(!key)return Response.json({error:'Fast2SMS API key is not configured.'},{status:503});
  const result=await db.from('message_deliveries').select('id,status,recipient_phone,provider_message_id').eq('campaign_id',input.campaignId).eq('provider','fast2sms').in('id',input.ids);
  if(result.error)throw result.error;
  let checked=0,unavailable=0,updated=0;
  const rows=(result.data??[]).filter(row=>row.provider_message_id&&['PENDING','SENT','ACCEPTED','DELIVERED','FAILED'].includes(row.status));
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(5,rows.length)},async()=>{
   while(cursor<rows.length){
    const row=rows[cursor++];
    try{
     const response=await fetch(`https://www.fast2sms.com/dev/whatsapp/${encodeURIComponent(row.provider_message_id!)}`,{headers:{authorization:key,accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
     if(!response.ok){unavailable++;continue;}
     const status=reportStatus(await response.json(),row.provider_message_id!,row.recipient_phone);
     if(!status){unavailable++;continue;}
     checked++;
     if(canApplyReport(row.status,status)){
      const change=await db.from('message_deliveries').update({status,...(status==='FAILED'?{last_error:'Fast2SMS reported delivery failure'}:{last_error:null})}).eq('id',row.id).eq('status',row.status).select('id');
      if(change.error){unavailable++;checked--;continue;}
      updated+=change.data?.length??0;
     }
    }catch{unavailable++;}
   }
  }));
  return Response.json({checked,updated,unavailable,eligible:rows.length});
 }catch(error){
  const message=error instanceof Error?error.message:'';
  return Response.json({error:message==='Unauthorized'||message==='Forbidden'?message:'Could not refresh Fast2SMS reports.'},{status:message==='Unauthorized'?401:message==='Forbidden'?403:400});
 }
}
