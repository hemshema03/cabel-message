import {z} from 'zod';
import {queueDatabase} from '@/lib/queue-db';
import {equalSecret} from '@/lib/queue-security';
import {queueLog} from '@/lib/queue';
// Cache Components requires the default Node.js runtime; explicit runtime exports are rejected.
export const maxDuration=15;
export async function POST(req:Request){
 if(!equalSecret(new URL(req.url).searchParams.get('token')??'',process.env.FAST2SMS_WEBHOOK_SECRET??''))return new Response(null,{status:401});
 const raw=await req.text();
 if(raw.length>1000000)return new Response(null,{status:413});
 try{
  const event=z.object({request_id:z.string().min(1).max(512),status:z.string(),phone_number_id:z.coerce.string()}).parse(JSON.parse(raw));
  const ack=new Map([['delivered',2],['read',3],['failed',-1]]).get(event.status.toLowerCase());
  if(!ack||event.phone_number_id!==process.env.FAST2SMS_PHONE_NUMBER_ID)return Response.json({ignored:true});
  const result=await queueDatabase().rpc('record_delivery_ack',{session_name:'fast2sms',message_id:event.request_id,ack_value:ack});
  if(result.error){queueLog('webhook_error',{code:result.error.code});return new Response(null,{status:503});}
  queueLog('ack_received',{ack});return Response.json({ok:true});
 }catch{return new Response(null,{status:400});}
}
