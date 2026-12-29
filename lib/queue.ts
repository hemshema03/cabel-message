import type {SupabaseClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {sendTemplate,messagingSettings,approvedTemplate,prepareSend,Fast2SmsError} from './fast2sms';
import {validatedHeader} from './payment-header';
import {readPaymentSettings,type PaymentSettings} from './payment-settings';
import type {MasterTemplate} from './template-master';
import {readApprovedTemplates} from './fast2sms-templates';
import {sendDelayMs} from './queue-config';
import {canClaimBefore,QUEUE_BUDGET_MS,sendTimeoutBefore,MIN_SEND_TIMEOUT_MS} from './queue-timing';

export function queueLog(event:string,fields:Record<string,unknown>={}){
 // Only call with identifiers, counters and codes, never request bodies or raw exceptions.
 console.info(JSON.stringify({scope:'whatsapp_queue',event,...fields}));
}
export async function processQueue(db:SupabaseClient,options:{campaignId?:string;deadline?:number;send?:typeof sendTemplate;pause?:(ms:number)=>Promise<void>;paymentSettings?:PaymentSettings;masterTemplates?:MasterTemplate[]}={}){
 const token=randomUUID(),deadline=options.deadline??Date.now()+QUEUE_BUDGET_MS,send=options.send??sendTemplate;
 const delay=sendDelayMs();
 const headers=new Map<string,string>();
 if(!canClaimBefore(deadline)){queueLog('batch_deferred',{batch:token,reason:'INSUFFICIENT_TIME'});return {busy:false,processed:0};}
 const rpc=async(name:string,args:Record<string,unknown>={})=>{const r=await db.rpc(name,args);if(r.error)throw new Error(`Queue database operation failed: ${name} (${r.error.code})`);return r.data;};
 if(!await rpc('acquire_queue',{owner:token}))return {busy:true,processed:0};
 let processed=0,preflightDone=false;
 queueLog('batch_started',{batch:token,campaign:options.campaignId??null});
 try{
  await rpc('recover_queue');
  const payment=options.paymentSettings??await readPaymentSettings(db);
  const master=options.masterTemplates??await readApprovedTemplates(db);
  const settings=messagingSettings(payment,master);
  if(!settings.configured||!settings.templates.length)throw new Error('Check Fast2SMS settings and active templates in Masters.');
  preflightDone=true;
  while(processed<5&&canClaimBefore(deadline)){
   const rows=await rpc('claim_queue',{owner:token,campaign:options.campaignId??null});
   const d=rows?.[0];if(!d)break;processed++;
   queueLog('claimed',{batch:token,delivery:d.id,campaign:d.campaign_id,attempt:d.attempt_count});
   let outcome:{status:string;message_id?:string;error?:string};
   let dispatched=false;
   try{
    const snapshot=d.template_data;
    if(!snapshot)throw new Error('Recreate this legacy campaign using an approved template.');
    const template=approvedTemplate(snapshot.id,snapshot.unpaid,snapshot.receipt===true,payment,master);
    if((template.imageHeader||template.paymentButton)&&!headers.has(d.campaign_id)){
     const {data,error}=await db.from('campaigns').select('target_filter').eq('id',d.campaign_id).single();
     if(error||!data?.target_filter||(template.imageHeader&&!data.target_filter.header))throw new Error('Campaign image missing. Check the WhatsApp header image in Settings.');
     if(template.paymentButton&&data.target_filter.payment_link!==template.link)throw new Error('Payment link changed or was not saved. Create a new campaign.');
     headers.set(d.campaign_id,template.imageHeader?data.target_filter.header:'');
    }
    const request=prepareSend(template,snapshot,d.recipient_phone,template.imageHeader?await validatedHeader(db,headers.get(d.campaign_id)!):undefined);
    if(request.message!==d.rendered_message)throw new Error('Template or payment details changed. Review and recreate this campaign.');
    // This transaction rechecks eligibility and records intent BEFORE any network send.
    if(!await rpc('begin_queue_send',{owner:token,delivery:d.id,delay_ms:delay}))continue;
    const timeoutMs=sendTimeoutBefore(deadline);
    // A local budget exhaustion is definitely before dispatch; never send a
    // request that cannot leave time to persist the outcome and release leases.
    if(timeoutMs<MIN_SEND_TIMEOUT_MS)throw new Error('Queue deadline exhausted before Fast2SMS dispatch; no send attempted');
    dispatched=true;
    const id=await send(request,timeoutMs);
    outcome=id?{status:'SENT',message_id:id}:{status:'UNKNOWN',error:'Fast2SMS returned success without a message ID; reconcile before retry'};
   }catch(error){
    outcome={status:dispatched?'UNKNOWN':'FAILED',error:dispatched?'Fast2SMS outcome uncertain. Check the provider before retrying.':error instanceof Error?error.message:'Unknown processing error'};
    // Only explicit rejection before acceptance is treated as a definite failure.
    if(error instanceof Fast2SmsError)outcome={status:'FAILED',error:error.message};
   }
   await rpc('finish_queue',{owner:token,delivery:d.id,outcome:outcome.status,message_id:outcome.message_id??null,failure:outcome.error??null,session_name:'fast2sms'});
   queueLog('delivery_finished',{batch:token,delivery:d.id,status:outcome.status});
   // A bounded, awaited delay; the database also enforces spacing across invocations.
   if(canClaimBefore(deadline,Date.now()+delay))await (options.pause??(ms=>new Promise(resolve=>setTimeout(resolve,ms))))(delay);
  }
  await rpc('settle_queue');
  queueLog('batch_finished',{batch:token,processed});
  return {busy:false,processed};
 }catch(error){
  if(!preflightDone){
   const failure=error instanceof Error?error.message:'Queue preflight failed';
   const saved=await db.rpc('record_queue_problem',{campaign:options.campaignId??null,failure});
   if(saved.error)queueLog('diagnostic_save_failed',{batch:token,code:saved.error.code});
  }
  queueLog('batch_failed',{batch:token,code:error instanceof Fast2SmsError?`Fast2SMS_HTTP_${error.status}`:error instanceof Error&&error.message.startsWith('Queue database operation failed:')?error.message:'PREFLIGHT_OR_NETWORK_ERROR'});
  throw error;
 }finally{await rpc('release_queue',{owner:token});}
}
