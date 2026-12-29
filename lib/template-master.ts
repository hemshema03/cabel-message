import type {SupabaseClient} from '@supabase/supabase-js';
import {z} from 'zod';

const templateField=z.enum(['name','area','customer_code','phone','amount','paid_amount','gpay','link']);
export const templateSettingsSchema=z.object({
 id:z.string().regex(/^[1-9]\d*$/).max(40),
 fields:z.array(templateField).max(100),
 unpaid:z.boolean(),
 active:z.boolean(),
}).strict();
export type TemplateSettings=z.infer<typeof templateSettingsSchema>;
export type CatalogTemplate=Omit<TemplateSettings,'fields'> & {
 label:string;
 language:string;
 body:string;
 fields:string[];
 imageHeader:boolean;
 paymentButton:boolean;
 issue?:string;
};

const templateRecordSchema=z.object({
 id:z.string().trim().regex(/^[1-9]\d*$/,'Invalid Fast2SMS message ID.').max(40),
 label:z.string().trim().min(1,'Missing Fast2SMS template name.').max(120),
 body:z.string().trim().min(1,'The approved message needs body text.').max(4000),
 unpaid:z.boolean(),
 active:z.boolean().default(true),
});
export const templateMasterSchema=templateRecordSchema.superRefine((value,ctx)=>{
 if(value.id==='51984'){
  const fields=[...value.body.matchAll(/{{(\w+)}}/g)].map(match=>match[1]);
  if(!value.unpaid||fields.join(',')!=='name,amount,gpay')ctx.addIssue({code:'custom',path:['body'],message:'Payment request 51984 must be a payment reminder with {{name}}, {{amount}}, and {{gpay}} in that order.'});
 }
 if(value.unpaid&&value.body.includes('{{paid_amount}}'))ctx.addIssue({code:'custom',message:'Amount received is only available for receipts.'});
 const rest=value.body.replace(/{{(name|amount|area|customer_code|phone|gpay|link|paid_amount)}}/g,'');
 if (/{{|}}/.test(rest))ctx.addIssue({code:'custom',path:['body'],message:'Use only the supported placeholders shown below.'});
 if(!value.unpaid&&value.body.includes('{{amount}}'))ctx.addIssue({code:'custom',path:['body'],message:'Amount is available only for payment reminders.'});
});
export type MasterTemplate=z.infer<typeof templateMasterSchema> & {imageHeader?:boolean;paymentButton?:boolean;language?:string};

export async function readMasterTemplates(db:SupabaseClient):Promise<MasterTemplate[]>{
 const {data,error}=await db.from('message_template_master').select('id,label,body,unpaid,active').order('label').order('id');
 if(error)throw new Error('Unable to load template master. Apply the latest database migrations.');
 return z.array(templateRecordSchema).parse(data);
}
