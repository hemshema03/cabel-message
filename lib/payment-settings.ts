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

export async function readPaymentSettings(db:SupabaseClient):Promise<PaymentSettings>{
 const result=await db.from('payment_settings').select('gpay,link').eq('id',true).maybeSingle();
 if(result.error)throw new Error('Unable to load payment settings from the database.');
 if(result.data){
  try{return paymentSettingsSchema.parse(result.data);}
  catch{throw new Error('Saved payment settings are invalid.');}
 }
 // Copy settings saved by earlier versions once, without overwriting a concurrent save.
 const legacy=await db.storage.from('payment-settings').download('payment.json');
 if(legacy.error){
  if(['400','404'].includes(String(legacy.error.statusCode))&&/not found|does not exist/i.test(legacy.error.message))return {gpay:'',link:''};
  throw new Error('Unable to load previous payment settings.');
 }
 let settings:PaymentSettings;
 try{settings=paymentSettingsSchema.parse(JSON.parse(await legacy.data.text()));}
 catch{throw new Error('Saved payment settings are invalid.');}
 const migrated=await db.from('payment_settings').upsert({id:true,...settings},{onConflict:'id',ignoreDuplicates:true});
 if(migrated.error)throw new Error('Unable to migrate payment settings to the database.');
 const current=await db.from('payment_settings').select('gpay,link').eq('id',true).single();
 if(current.error)throw new Error('Unable to load payment settings from the database.');
 return paymentSettingsSchema.parse(current.data);
}

export async function savePaymentSettings(db:SupabaseClient,settings:PaymentSettings){
 const validated=paymentSettingsSchema.parse(settings);
 const result=await db.from('payment_settings').upsert({id:true,...validated},{onConflict:'id'});
 if(result.error)throw new Error('Unable to save payment settings to the database.');
 return validated;
}
