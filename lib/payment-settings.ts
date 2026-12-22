import type {SupabaseClient} from '@supabase/supabase-js';
import {z} from 'zod';

export const paymentSettingsSchema=z.object({
 gpay:z.string().trim().regex(/^(?:\+?91)?[6-9]\d{9}$/,'Enter a valid Indian GPay mobile number.'),
 link:z.string().trim().max(2048).refine(value=>{
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&!/[|\s]/.test(value);}
  catch{return false;}
 },'Enter a valid HTTPS payment link.'),
});
export type PaymentSettings=z.infer<typeof paymentSettingsSchema>;
const bucket='payment-settings',object='payment.json';

export async function readPaymentSettings(db:SupabaseClient):Promise<PaymentSettings>{
 const result=await db.storage.from(bucket).download(object);
 if(result.error){
  if(['400','404'].includes(String(result.error.statusCode))&&/not found|does not exist/i.test(result.error.message)){
   return {gpay:process.env.GPAY_NUMBER?.trim()??'',link:process.env.PAYMENT_LINK?.trim()??''};
  }
  throw new Error('Unable to load payment settings.');
 }
 try{return paymentSettingsSchema.parse(JSON.parse(await result.data.text()));}
 catch{throw new Error('Saved payment settings are invalid.');}
}

export async function savePaymentSettings(db:SupabaseClient,settings:PaymentSettings){
 const validated=paymentSettingsSchema.parse(settings);
 const found=await db.storage.getBucket(bucket);
 if(found.error){
  if(String(found.error.statusCode)!=='404')throw new Error('Unable to access payment settings storage.');
  const created=await db.storage.createBucket(bucket,{public:false,fileSizeLimit:8192,allowedMimeTypes:['application/json']});
  if(created.error&&!/already exists/i.test(created.error.message))throw new Error('Unable to create payment settings storage.');
 }
 const result=await db.storage.from(bucket).upload(object,JSON.stringify(validated),{contentType:'application/json',upsert:true,cacheControl:'0'});
 if(result.error)throw new Error('Unable to save payment settings. Check Supabase storage.');
 return validated;
}
