import {z} from 'zod';
import {fillTemplate,type Contact,type Template} from './message-templates';
import type {PaymentSettings} from './payment-settings';
import {templateMasterSchema,type MasterTemplate} from './template-master';

const numeric=/^[1-9]\d*$/;
const extra=z.object({id:z.string().regex(numeric),label:z.string().trim().min(1),body:z.string().trim().min(1).max(4000),unpaid:z.boolean()});
export function messagingSettings(payment?:PaymentSettings,master:MasterTemplate[]=[]){
 const missing:string[]=[];
 const templates:Template[]=[];
 const env=process.env;
 if(!env.FAST2SMS_API_KEY?.trim()||env.FAST2SMS_API_KEY==='REPLACE_ME')missing.push('FAST2SMS_API_KEY');
 if(!numeric.test(env.FAST2SMS_PHONE_NUMBER_ID??''))missing.push('FAST2SMS_PHONE_NUMBER_ID');
 const configured=missing.length===0;
 const gpay=payment?.gpay??'',link=payment?.link??'';
 const add=(item:z.infer<typeof extra> & {receipt?:boolean;imageHeader?:boolean;paymentButton?:boolean})=>{
  const rest=item.body.replace(/{{(name|amount|area|customer_code|phone|gpay|link|paid_amount)}}/g,'');
  if((!item.receipt&&item.body.includes("{{paid_amount}}"))||/{{|}}/.test(rest)||(!item.unpaid&&item.body.includes('{{amount}}'))||templates.some(t=>t.id===item.id))throw new Error('Invalid template');
  const usesGpay=item.body.includes('{{gpay}}'),usesLink=item.body.includes('{{link}}')||!!item.paymentButton;
  const invalidGpay=usesGpay&&!/^(?:\+?91)?[6-9]\d{9}$/.test(gpay);
  const invalidLink=usesLink&&(!/^https:\/\/[^|\s]+$/i.test(link)||!URL.canParse(link));
  if(invalidGpay)missing.push('GPay number in Settings');
  if(invalidLink)missing.push('Payment link in Settings');
  if(!invalidGpay&&!invalidLink&&numeric.test(item.id))templates.push({...item,gpay:usesGpay?gpay:'',link:usesLink?link:''});
 };
 if(env.FAST2SMS_EXTRA_TEMPLATES){
  try{
   const extras=extra.array().parse(JSON.parse(env.FAST2SMS_EXTRA_TEMPLATES));
   for(const item of extras)if(item.id!=='51984'&&!master.some(saved=>saved.id===item.id))add(item);
  }
  catch{missing.push('FAST2SMS_EXTRA_TEMPLATES');}
 }
 for(const item of master)if(item.active){
  if(!templateMasterSchema.safeParse(item).success){missing.push('Update unsupported template fields in Masters');continue;}
  add({...item,...(item.id==='51984'?{imageHeader:true,paymentButton:true}:{})});
 }
 return {configured,templates,missing:[...new Set(missing)]};
}
export function approvedTemplate(id:string,unpaid:boolean,receipt=false,payment?:PaymentSettings,master:MasterTemplate[]=[]){
 const settings=messagingSettings(payment,master);
 const template=settings.templates.find(t=>t.id===id&&t.unpaid===unpaid&&!!t.receipt===receipt);
 if(!settings.configured||!template)throw new Error('Check Fast2SMS credentials and approved templates in Settings.');
 return template;
}

export function prepareSend(template:Template,row:Contact,phone:string,mediaUrl?:string){
 if(template.imageHeader&&(!mediaUrl||!mediaUrl.startsWith("https://")))throw new Error("Missing payment request image. Check Settings.");
 if(!/^91[6-9]\d{9}$/.test(phone))throw new Error('Expected an Indian mobile number.');
 const {message,parameters}=fillTemplate(template,row);
 if(parameters.some(value=>!value.trim()||/[|\r\n\t]/.test(value)))throw new Error('Missing or invalid template variable.');
 return {message,parameters,number:phone.slice(2),id:template.id,mediaUrl:template.imageHeader?mediaUrl:undefined,paymentLink:template.paymentButton?template.link:undefined};
}
export class Fast2SmsError extends Error{
 constructor(public status:number){super('Fast2SMS rejected the request (HTTP '+status+'). Check the template, credentials and balance.');}
}

export async function sendTemplate(request:ReturnType<typeof prepareSend>,timeoutMs:number){
 if(request.id==='51984'){
  if(!request.mediaUrl||!request.paymentLink)throw new Error('Missing payment request image or payment link.');
  const url=`https://www.fast2sms.com/dev/whatsapp/v26.0/${encodeURIComponent(process.env.FAST2SMS_PHONE_NUMBER_ID!)}/messages`;
  const response=await fetch(url,{method:'POST',headers:{Authorization:process.env.FAST2SMS_API_KEY!.trim(),Accept:'application/json','Content-Type':'application/json'},signal:AbortSignal.timeout(timeoutMs),cache:'no-store',redirect:'error',body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:'91'+request.number,type:'template',template:{name:'payment_request',language:{code:'ta'},components:[{type:'header',parameters:[{type:'image',image:{link:request.mediaUrl}}]},{type:'body',parameters:request.parameters.map(text=>({type:'text',text}))},{type:'button',sub_type:'payment_request',index:'0',parameters:[{type:'action',action:{payment_request:{payment_setting:{type:'payment_link',payment_link:{uri:request.paymentLink}}}}}]}]}})});
  if([400,401,403,404,422,429].includes(response.status))throw new Fast2SmsError(response.status);
  if(!response.ok)throw new Error('Fast2SMS response uncertain');
  const data=await response.json();
  if(data?.return===false||data?.error)throw new Fast2SmsError(response.status);
  return typeof data?.request_id==='string'?data.request_id.trim():'';
 }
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
