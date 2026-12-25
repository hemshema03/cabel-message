import {z} from 'zod';
import type {SupabaseClient} from '@supabase/supabase-js';
import {readMasterTemplates,templateMasterSchema,type MasterTemplate,type CatalogTemplate} from './template-master';

const id=z.union([z.string(),z.number().int().positive()]).transform(String).pipe(z.string().regex(/^[1-9]\d*$/));
const component=z.object({
 type:z.string(),format:z.string().optional(),text:z.string().optional(),
 buttons:z.array(z.object({type:z.string()})).optional(),
});
const providerTemplate=z.object({
 message_id:id,phone_number_id:id.optional(),template_name:z.string().trim().min(1).max(120),
 language:z.string().min(1),status:z.string(),components:z.array(component),
});
const responseSchema=z.object({
 success:z.literal(true),
 data:z.array(z.object({phone_number_id:id,templates:z.array(z.unknown()).nullish()})),
});

export async function fetchApprovedTemplates(){
 const key=process.env.FAST2SMS_API_KEY?.trim(),phone=process.env.FAST2SMS_PHONE_NUMBER_ID;
 if(!key||key==='REPLACE_ME'||!phone||!/^[1-9]\d*$/.test(phone))throw new Error('Configure the Fast2SMS API key and phone number ID.');
 const url=new URL('https://www.fast2sms.com/dev/dlt_manager/whatsapp');
 url.searchParams.set('type','template');
 url.searchParams.set('phone_number_id',phone);
 try{
  const response=await fetch(url,{headers:{Authorization:key,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error();
  return parseApprovedTemplates(await response.json(),phone);
 }catch{
  throw new Error('Unable to load approved templates from Fast2SMS. Check credentials and retry.');
 }
}

export function parseApprovedTemplates(payload:unknown,phone:string){
 const accounts=responseSchema.parse(payload).data;
 const records=accounts.filter(account=>account.phone_number_id===phone).flatMap(account=>account.templates??[]);
 const templates:CatalogTemplate[]=[];
 for(const record of records){
  const parsed=providerTemplate.safeParse(record);
  if(!parsed.success)continue;
  const item=parsed.data;
  if(item.status.toLowerCase()!=='approved'||(item.phone_number_id&&item.phone_number_id!==phone))continue;
  const body=item.components.find(part=>part.type==='BODY')?.text?.trim();
  if(!body||body.length>4000)continue;
  const variables=[...body.matchAll(/{{(\d+)}}/g)];
  const unsupported=item.components.some(part=>{
   if(part.type==='HEADER')return part.format!=='IMAGE';
   if(part.type==='BUTTONS')return part.buttons?.length!==1||part.buttons[0].type!=='PAYMENT_REQUEST';
   return part.type!=='BODY'&&part.type!=='FOOTER';
  });
  const invalidVariables=variables.some((match,index)=>match[1]!==String(index+1))||/{{|}}/.test(body.replace(/{{\d+}}/g,''));
  const imageHeader=item.components.some(part=>part.type==='HEADER');
  const paymentButton=item.components.some(part=>part.type==='BUTTONS');
  templates.push({
   id:item.message_id,label:item.template_name,language:item.language,body,imageHeader,paymentButton,
   fields:variables.map(()=>''),unpaid:paymentButton,active:false,
   issue:unsupported||invalidVariables?'Only text, image headers, payment buttons and sequential body variables are supported.':undefined,
  });
 }
 return templates.sort((a,b)=>a.label.localeCompare(b.label));
}

export function mappedTemplate(source:CatalogTemplate,settings:Pick<CatalogTemplate,'fields'|'unpaid'|'active'>):MasterTemplate{
 if(source.issue||settings.fields.length!==source.fields.length)throw new Error('Refresh Fast2SMS templates and check the variable mapping.');
 const body=source.body.replace(/{{(\d+)}}/g,(_,position)=>'{{'+settings.fields[Number(position)-1]+'}}');
 const record=templateMasterSchema.safeParse({id:source.id,label:source.label,body,unpaid:settings.unpaid,active:settings.active});
 if(!record.success)throw new Error(record.error.issues[0].message);
 return record.data;
}

export async function templateCatalog(db:SupabaseClient){
 const [approved,saved]=await Promise.all([fetchApprovedTemplates(),readMasterTemplates(db)]);
 return approved.map(item=>{
  const previous=saved.find(row=>row.id===item.id);
  if(!previous)return item;
  const fields=[...previous.body.matchAll(/{{(\w+)}}/g)].map(match=>match[1]);
  const matches=fields.length===item.fields.length&&templateMasterSchema.safeParse(previous).success;
  return {...item,fields:matches?fields:item.fields,unpaid:previous.unpaid,active:matches&&previous.active&&!item.issue};
 });
}

export async function readApprovedTemplates(db:SupabaseClient):Promise<MasterTemplate[]>{
 const catalog=await templateCatalog(db);
 return catalog.filter(item=>item.active).map(item=>({
  ...mappedTemplate(item,item),language:item.language,imageHeader:item.imageHeader,paymentButton:item.paymentButton,
 }));
}
