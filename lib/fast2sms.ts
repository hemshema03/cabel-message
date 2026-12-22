import {z} from 'zod';
import {defaultPaymentReminder,plainPaymentReminder,paymentReceipt,paymentRequest,fillTemplate,type Contact,type Template} from './message-templates';

const numeric=/^[1-9]\d*$/;
const extra=z.object({id:z.string().regex(numeric),label:z.string().trim().min(1),body:z.string().trim().min(1).max(4000),unpaid:z.boolean()});
export function messagingSettings(){
 const missing:string[]=[];
 const templates:Template[]=[];
 const locked:string[]=[];
 const env=process.env;
 if(!env.FAST2SMS_API_KEY?.trim()||env.FAST2SMS_API_KEY==='REPLACE_ME')missing.push('FAST2SMS_API_KEY');
 if(!numeric.test(env.FAST2SMS_PHONE_NUMBER_ID??''))missing.push('FAST2SMS_PHONE_NUMBER_ID');
 const configured=missing.length===0;
 const gpay=env.GPAY_NUMBER?.trim()??'',link=env.PAYMENT_LINK?.trim()??'';
 const add=(item:z.infer<typeof extra> & {receipt?:boolean;imageHeader?:boolean})=>{
  const rest=item.body.replace(/{{(name|amount|area|gpay|link|paid_amount)}}/g,'');
  if((!item.receipt&&item.body.includes("{{paid_amount}}"))||/{{|}}/.test(rest)||(!item.unpaid&&item.body.includes('{{amount}}'))||templates.some(t=>t.id===item.id))throw new Error('Invalid template');
  const usesGpay=item.body.includes('{{gpay}}'),usesLink=item.body.includes('{{link}}');
  const invalidGpay=usesGpay&&!/^(?:\+?91)?[6-9]\d{9}$/.test(gpay);
  const invalidLink=usesLink&&(!/^https:\/\/[^|\s]+$/i.test(link)||!URL.canParse(link));
  if(invalidGpay)missing.push('GPAY_NUMBER');
  if(invalidLink)missing.push('PAYMENT_LINK');
  if(!invalidGpay&&!invalidLink&&numeric.test(item.id))templates.push({...item,gpay:usesGpay?gpay:'',link:usesLink?link:''});
 };
 add({id:'51984',label:'Tamil payment request (payment_request)',body:paymentRequest,unpaid:true,imageHeader:true});
 const receiptId=env.FAST2SMS_RECEIPT_MESSAGE_ID??'';
 if(numeric.test(receiptId)&&receiptId!=="51984")add({id:receiptId,label:'English payment receipt',body:paymentReceipt,unpaid:false,receipt:true});
 else missing.push('FAST2SMS_RECEIPT_MESSAGE_ID');
 for(const [key,approved,label,body] of [
  ['FAST2SMS_PAYMENT_MESSAGE_ID',env.FAST2SMS_PAYMENT_APPROVED,'Tamil reminder (bold)',defaultPaymentReminder],
  ['FAST2SMS_PLAIN_MESSAGE_ID',env.FAST2SMS_PLAIN_APPROVED,'Tamil reminder (plain text)',plainPaymentReminder],
 ] as const){
  if(approved!=='true'){locked.push(label);continue;}
  const id=env[key]??'';
  if(!numeric.test(id)||templates.some(t=>t.id===id)){missing.push(key);continue;}
  add({id,label,body,unpaid:true});
 }
 if(env.FAST2SMS_EXTRA_TEMPLATES){
  try{
   const extras=extra.array().parse(JSON.parse(env.FAST2SMS_EXTRA_TEMPLATES));
   for(const item of extras){
    if(locked.length&&(item.unpaid||[defaultPaymentReminder,plainPaymentReminder].includes(item.body)||[env.FAST2SMS_PAYMENT_MESSAGE_ID,env.FAST2SMS_PLAIN_MESSAGE_ID].includes(item.id)))throw new Error('Reminder pending review');
    add(item);
   }
  }
  catch{missing.push('FAST2SMS_EXTRA_TEMPLATES');}
 }
 return {configured,templates,locked,missing:[...new Set(missing)]};
}
export function approvedTemplate(id:string,unpaid:boolean,receipt=false){
 const settings=messagingSettings();
 const template=settings.templates.find(t=>t.id===id&&t.unpaid===unpaid&&!!t.receipt===receipt);
 if(!template&&unpaid&&settings.locked.length)throw new Error('Tamil reminder locked — Not approved yet.');
 if(!settings.configured||!template)throw new Error('Check Fast2SMS credentials and approved templates in Settings.');
 return template;
}

export function prepareSend(template:Template,row:Contact,phone:string,mediaUrl?:string){
 if(template.imageHeader&&(!mediaUrl||!mediaUrl.startsWith("https://")))throw new Error("Missing payment request image. Check Settings.");
 if(!/^91[6-9]\d{9}$/.test(phone))throw new Error('Expected an Indian mobile number.');
 const {message,parameters}=fillTemplate(template,row);
 if(parameters.some(value=>!value.trim()||/[|\r\n\t]/.test(value)))throw new Error('Missing or invalid template variable.');
 return {message,parameters,number:phone.slice(2),id:template.id,mediaUrl:template.imageHeader?mediaUrl:undefined};
}
export class Fast2SmsError extends Error{
 constructor(public status:number){super('Fast2SMS rejected the request (HTTP '+status+'). Check the template, credentials and balance.');}
}

export async function sendTemplate(request:ReturnType<typeof prepareSend>,timeoutMs:number){
 const url=new URL('https://www.fast2sms.com/dev/whatsapp');
 url.searchParams.set('phone_number_id',process.env.FAST2SMS_PHONE_NUMBER_ID!);
 url.searchParams.set('message_id',request.id);
 url.searchParams.set('numbers',request.number);
 if(request.mediaUrl)url.searchParams.set('media_url',request.mediaUrl);
 if(request.parameters.length)url.searchParams.set('variables_values',request.parameters.join('|'));
 const response=await fetch(url,{
  headers:{Authorization:process.env.FAST2SMS_API_KEY!.trim(),Accept:'application/json'},
  signal:AbortSignal.timeout(timeoutMs),cache:'no-store',redirect:'error',
 });
 if([400,401,403,404,422,429].includes(response.status))throw new Fast2SmsError(response.status);
 if(!response.ok)throw new Error('Fast2SMS response uncertain');
 const data=await response.json();
 if(data?.return===false)throw new Fast2SmsError(response.status);
 return typeof data?.request_id==='string'?data.request_id.trim():'';
}
