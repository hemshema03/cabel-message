import {after} from 'next/server';
import {queueDatabase} from '@/lib/queue-db';
import {processQueue,queueLog} from '@/lib/queue';
import {canClaimBefore,QUEUE_BUDGET_MS} from '@/lib/queue-timing';
// Cache Components requires the default Node.js runtime; explicit runtime exports are rejected.
export const maxDuration=60;
import { authorized, database } from '@/lib/db';
import { customer,bill,month,safeCell } from '@/lib/domain';
import {approvedTemplate,messagingSettings,prepareSend} from '@/lib/fast2sms';
import {currentHeader,saveHeader,signedHeader} from '@/lib/payment-header';
import {readPaymentSettings,savePaymentSettings,paymentSettingsSchema} from '@/lib/payment-settings';
import {readMasterTemplates,templateMasterSchema} from '@/lib/template-master';
import type {Template} from '@/lib/message-templates';

function campaignBody(template:Template){
 return template.body.replaceAll('{{gpay}}',()=>template.gpay).replaceAll('{{link}}',()=>template.link);
}
async function templateConfig(){
 const db=queueDatabase();
 const [payment,master]=await Promise.all([readPaymentSettings(db),readMasterTemplates(db)]);
 return {payment,master};
}
async function getApprovedTemplate(id:string,unpaid:boolean,receipt=false){
 const {payment,master}=await templateConfig();
 return approvedTemplate(id,unpaid,receipt,payment,master);
}
import { z } from 'zod';
import {queueResult} from '@/lib/queue-result';
import {previewUnpaid,unpaidRecipient} from '@/lib/unpaid-upload';
import {stopCampaign} from '@/lib/stop-campaign';
import {queueUpload,queueBalanceReminders} from '@/lib/queue-upload';
import {bulkPayment,paymentFilter,receiptAmount} from '@/lib/payments';
import {areaAudience,readAllPages} from '@/lib/area-messaging';

async function handle(req:Request,{params}:{params:Promise<{path:string[]}>}){try{
const deadline=Date.now()+QUEUE_BUDGET_MS;
const kickQueue=(campaignId:string)=>after(async()=>{try{if(canClaimBefore(deadline))await processQueue(queueDatabase(),{campaignId,deadline});}catch{queueLog('kickoff_failed',{campaign:campaignId,code:'PROCESS_FAILED'});}});
const {path}=await params;const route=path.join('/');const url=new URL(req.url);
if(route==='login'&&req.method==='POST'){const data=z.object({email:z.string().email(),password:z.string().min(1)}).parse(await req.json());const db=await database();const result=await db.auth.signInWithPassword(data);if(result.error)throw result.error;return Response.json({ok:true});}
const db=await authorized();
const body=req.method==='GET'?null:req.headers.get('content-type')?.includes('application/json')?await req.json():null;
const result=async(q:PromiseLike<{data:unknown,error:unknown}>)=>{const r=await q;if(r.error)throw r.error;return Response.json(r.data);};
if(route==='settings/payment-header'&&['GET','POST'].includes(req.method)){
 const storage=queueDatabase();
 let name:string;
 if(req.method==='POST'){
  const file=(await req.formData()).get('image');
  if(!(file instanceof File))throw new Error('Choose a JPEG or PNG image.');
  name=await saveHeader(storage,file);
 }else name=await currentHeader(storage);
 return Response.json({url:await signedHeader(storage,name)},{headers:{'Cache-Control':'no-store'}});
}
if(route==='settings/payment'&&['GET','POST'].includes(req.method)){
 const storage=queueDatabase();
 const input=req.method==='POST'?paymentSettingsSchema.safeParse(body):null;
 if(input&&!input.success)return Response.json({error:input.error.issues[0]?.message??'Invalid payment settings.'},{status:400});
 const settings=input?.success?await savePaymentSettings(storage,input.data):await readPaymentSettings(storage);
 return Response.json(settings,{headers:{'Cache-Control':'no-store'}});
}
if(route==='logout'){await db.auth.signOut();return Response.json({ok:true});}
if(route==='template-master'&&['GET','POST'].includes(req.method)){
 const service=queueDatabase();
 if(req.method==='GET')return Response.json(await readMasterTemplates(service),{headers:{'Cache-Control':'no-store'}});
 const envelope=z.object({template:z.unknown(),editing:z.boolean()}).safeParse(body);
 if(!envelope.success)return Response.json({error:'Invalid template request.'},{status:400});
 const input=templateMasterSchema.safeParse(envelope.data.template);
 if(!input.success)return Response.json({error:input.error.issues[0]?.message??'Invalid template.'},{status:400});
 const values={...input.data,updated_at:new Date().toISOString()};
 const saved=envelope.data.editing?await service.from('message_template_master').update(values).eq('id',input.data.id).select('id').maybeSingle():await service.from('message_template_master').insert(values).select('id').single();
 if(saved.error||!saved.data)return Response.json({error:envelope.data.editing?'Unable to update template. Refresh and try again.':'Unable to add template. Check whether this message ID already exists.'},{status:400});
 return Response.json(input.data);
}
if(route==='fast2sms/status'&&req.method==='GET'){
 const {payment,master}=await templateConfig();
 return Response.json(messagingSettings(payment,master),{headers:{'Cache-Control':'no-store'}});
}
if(route==='collection-agents'&&req.method==='GET'){
 const rows=await readAllPages(async offset=>{
  const {data,error}=await db.from('customer_master').select('name').eq('kind','agent').order('name').range(offset,offset+99);
  if(error)throw error;
  return data??[];
 },100000);
 return Response.json(rows.map(row=>row.name));
}
if(route==='agent-recipients'&&req.method==='GET'){
 const agent=z.string().trim().min(1).max(1000).parse(url.searchParams.get('agent'));
 const rows=await readAllPages(async offset=>{
  const {data,error}=await db.from('customers').select('id,customer_code,name,cin,phone,area,balance,is_active,opted_out')
   .eq('profile->>agent',agent).eq('is_active',true).eq('opted_out',false).order('id').range(offset,offset+99);
  if(error)throw error;
  return data??[];
 });
 return Response.json(rows.filter(row=>/^[1-9]\d{10,14}$/.test(row.phone)));
}
if(route==='announcement-recipients'&&req.method==='GET'){
 const agent=url.searchParams.get('agent');
 const selectedAgent=agent ? z.string().trim().min(1).max(1000).parse(agent) : null;
 const rows=await readAllPages(async offset=>{
  let query=db.from('customers').select('id,customer_code,name,cin,phone,area,balance,is_active,opted_out,profile').order('customer_code').order('id').range(offset,offset+99);
  if(selectedAgent)query=query.eq('profile->>agent',selectedAgent);
  const {data,error}=await query;
  if(error)throw error;
  return data??[];
 },100000);
 return Response.json(rows,{headers:{'Cache-Control':'no-store'}});
}
if(route==='unpaid/accounts'&&req.method==='GET'){
 const accrued=await db.rpc('accrue_customer_bills');
 if(accrued.error)throw accrued.error;
 const accounts=await readAllPages(async offset=>{
  const {data,error}=await db.from('customers').select('id,customer_code,name,cin,phone,area,is_active,opted_out,profile,unpaid_amount:balance').gt('balance',0).order('customer_code').order('id').range(offset,offset+99);
  if(error)throw error;
  return data??[];
 },100000);
 return Response.json(accounts,{headers:{'Cache-Control':'no-store'}});
}
if(route==='areas'&&req.method==='GET'){
const rows=await readAllPages(async offset=>{const r=await db.from('customers').select('area').order('id').range(offset,offset+99);if(r.error)throw r.error;return r.data??[];},100000);
return Response.json([...new Set(rows.map(r=>r.area as string).filter(a=>a&&a.trim()))].sort((a,b)=>a.localeCompare(b)));
}
if(route==='area-recipients'&&req.method==='GET'){
const input=areaAudience.parse(Object.fromEntries(url.searchParams));
const rows=await readAllPages(async offset=>{
 if(input.kind==='unpaid'){const r=await db.from('monthly_bills').select('unpaid_amount,payment_status,bill_month,customers!inner(id,customer_code,name,cin,phone,area,is_active,opted_out)').eq('bill_month',input.month!).eq('customers.area',input.area).eq('customers.is_active',true).eq('customers.opted_out',false).neq('payment_status','PAID').gt('unpaid_amount',0).order('id').range(offset,offset+99);if(r.error)throw r.error;return (r.data??[]).map(({customers,...b})=>({...b,...(Array.isArray(customers)?customers[0]:customers),balance:null}));}
 const r=await db.from('customers').select('id,customer_code,name,cin,phone,area,balance,is_active,opted_out').eq('area',input.area).eq('is_active',true).eq('opted_out',false).order('id').range(offset,offset+99);if(r.error)throw r.error;return r.data??[];
});return Response.json(rows.filter(r=>/^[1-9]\d{10,14}$/.test(r.phone)));
}
if(route==='imports/preview'){const form=await req.formData();const file=form.get('file');if(!(file instanceof File)||file.size>5000000)throw new Error('Choose an .xlsx file under 5 MB');const ExcelJS=await import('exceljs');const book=new ExcelJS.Workbook();await book.xlsx.load(await file.arrayBuffer());const sheet=book.worksheets[0];if(!sheet||sheet.rowCount>10001)throw new Error('Maximum 10,000 rows');const headers=(sheet.getRow(1).values as unknown[]).slice(1).map(String);const rows:Record<string,string>[]=[];sheet.eachRow((r,n)=>{if(n>1){const row:Record<string,string>={};headers.forEach((h,i)=>row[h]=r.getCell(i+1).text);rows.push(row);}});if(form.get('kind')==='UNPAID')return Response.json({rows:previewUnpaid(headers,rows)});const existing=await readAllPages(async offset=>{const r=await db.from('customers').select('customer_code').order('id').range(offset,offset+99);if(r.error)throw r.error;return r.data??[];},100000);return Response.json({headers,rows,existingCodes:existing.map(c=>c.customer_code)});}
if(route==='unpaid/campaigns'&&req.method==='POST'){
 const input=z.object({id:z.string().uuid(),file_name:z.string().min(1).max(255),message_id:z.string(),rows:z.array(unpaidRecipient).min(1).max(10000)}).parse(body);
 if(new Set(input.rows.map(row=>row.customer_code)).size!==input.rows.length)throw new Error('Select each STB / User ID only once.');
 const template=await getApprovedTemplate(input.message_id,true);
 const storage=template.imageHeader?queueDatabase():undefined;
 const header=storage?await currentHeader(storage):undefined;
 const mediaUrl=storage&&header?await signedHeader(storage,header):undefined;
 for(const row of input.rows)prepareSend(template,row,row.phone,mediaUrl);
 const saved=await db.from('campaigns').upsert({id:input.id,title:'Unpaid Excel - '+input.file_name,type:'PAYMENT_REMINDER',template:campaignBody(template),target_filter:{message_id:template.id,header,payment_link:template.paymentButton?template.link:undefined,source:'UNPAID_UPLOAD',file_name:input.file_name,rows:input.rows}},{onConflict:'id',ignoreDuplicates:true});
 if(saved.error)throw saved.error;
 return Response.json({id:input.id});
}
if(route==='imports/commit'){const input=z.object({kind:z.enum(['CUSTOMERS','UNPAID']),file_name:z.string(),rows:z.array(z.record(z.string(),z.unknown())).max(10000),cin_updates:z.array(z.object({customer_code:z.string().trim().min(1),cin:z.string().trim().min(1)})).max(10000).default([])}).parse(body);if(input.kind==='CUSTOMERS'){const unique=new Map<string,ReturnType<typeof customer.parse>>();for(const row of input.rows){const code=String(row.customer_code??'').trim();if(!unique.has(code))unique.set(code,customer.parse(row));}const candidates=[...unique.values()];const recipients=[];for(let offset=0;offset<candidates.length;offset+=100){const saved=await db.from('customers').upsert(candidates.slice(offset,offset+100),{onConflict:'customer_code',ignoreDuplicates:true}).select('*');if(saved.error)throw saved.error;recipients.push(...(saved.data??[]));}const cinRows=[...input.cin_updates,...candidates.filter(row=>row.cin).map(({customer_code,cin})=>({customer_code,cin}))];let cinUpdated=0;if(cinRows.length){const synced=await db.rpc('update_customer_cins',{rows:cinRows});if(synced.error)throw synced.error;cinUpdated=Number(synced.data??0);}if(recipients.length){const logged=await db.from('import_batches').insert({kind:input.kind,file_name:input.file_name,row_count:recipients.length});if(logged.error)throw logged.error;}return Response.json({recipients,added:recipients.length,skipped:input.rows.length-recipients.length,cin_updated:cinUpdated});}const seen=new Set();const rows=input.rows.map(r=>{const c=customer.parse(r);if(seen.has(c.customer_code))throw new Error('Duplicate customer code '+c.customer_code);seen.add(c.customer_code);return input.kind==='UNPAID'?{...c,...bill.parse(r)}:c;});const imported=await db.rpc('commit_import',{kind:input.kind,file_name:input.file_name,rows});if(imported.error)throw imported.error;const recipients=[];for(let offset=0;offset<rows.length;offset+=100){const batch=rows.slice(offset,offset+100);const lookup=await db.from('customers').select('*').in('customer_code',batch.map(r=>r.customer_code));if(lookup.error)throw lookup.error;for(const c of lookup.data??[]){const r=batch.find(r=>r.customer_code===c.customer_code);recipients.push({...r,...c});}}return Response.json({recipients});}
if(route==='customers'&&req.method==='POST'){const saved=await db.from('customers').insert(customer.parse(body)).select().single();if(saved.error?.code==='23505')return Response.json({error:'This STB / User ID is already in Announcements.'},{status:409});if(saved.error)throw saved.error;return Response.json(saved.data);}
if(path[0]==='customers'&&path[1]&&req.method==='PATCH')return result(db.from('customers').update(customer.partial().parse(body)).eq('id',z.string().uuid().parse(path[1])).select());
if(route==='bills/mark-paid'&&req.method==='POST'){const input=bulkPayment.parse(body);return result(db.from('monthly_bills').update({payment_status:'PAID',unpaid_amount:0}).in('id',input.ids).eq('bill_month',input.bill_month).neq('payment_status','PAID').select('id,customer_id'));}
if(path[0]==='bills'&&path[1]&&req.method==='PATCH')return result(db.from('monthly_bills').update(bill.partial().parse(body)).eq('id',z.string().uuid().parse(path[1])).select());
if(route==='receipts'&&req.method==='POST'){
 const input=z.object({id:z.string().uuid(),customer_id:z.string().uuid(),message_id:z.string(),paid_amount:receiptAmount,confirmed:z.literal(true)}).parse(body);
 const template=await getApprovedTemplate(input.message_id,false,true);
 const saved=await db.from('campaigns').upsert({
  id:input.id,title:'Payment receipt',type:'PAYMENT_RECEIPT',template:template.body,
  target_filter:{ids:[input.customer_id],message_id:template.id,paid_amount:input.paid_amount},
 },{onConflict:'id',ignoreDuplicates:true});
 if(saved.error)throw saved.error;
 return Response.json({id:input.id});
}
if(route==='campaigns'&&req.method==='POST'){const data=z.object({title:z.string().min(1),type:z.enum(['PAYMENT_REMINDER','BREAKDOWN','MAINTENANCE','RESTORED','CUSTOM']),message_id:z.string(),bill_month:month.optional(),target_filter:z.object({source:z.literal('ACCOUNT_BALANCE').optional(),agent:z.string().trim().min(1).max(1000).optional(),area:z.string().optional(),ids:z.array(z.string().uuid()).min(1).max(10000)})}).parse(body);const {message_id,...campaign}=data;
 if(campaign.target_filter.source==='ACCOUNT_BALANCE'&&campaign.type!=='PAYMENT_REMINDER')throw new Error('Account balance campaigns require a payment reminder.');
 const template=await getApprovedTemplate(message_id,campaign.type==='PAYMENT_REMINDER');
 return result(db.from('campaigns').insert({...campaign,template:campaignBody(template),target_filter:{...campaign.target_filter,message_id,header:template.imageHeader?await currentHeader(queueDatabase()):undefined,payment_link:template.paymentButton?template.link:undefined}}).select().single());}
if(path[0]==='campaigns'&&path[2]==='send'&&req.method==='POST'){const input=z.object({confirmed:z.literal(true),allow_resend:z.boolean().default(false)}).parse(body);const uploaded=await db.from('campaigns').select('target_filter,type,template').eq('id',path[1]).single();if(uploaded.error)throw uploaded.error;
 const template=await getApprovedTemplate(uploaded.data.target_filter?.message_id,uploaded.data.type==='PAYMENT_REMINDER',uploaded.data.type==='PAYMENT_RECEIPT');
 if(campaignBody(template)!==uploaded.data.template)throw new Error('Template changed. Create a new campaign.');
 if(template.paymentButton&&uploaded.data.target_filter?.payment_link!==template.link)throw new Error('Payment link changed or was not saved. Create a new campaign.');
 if(uploaded.data.target_filter?.source==='ACCOUNT_BALANCE'){const queued=await queueBalanceReminders(db,path[1]);if(queued.recipient_count)kickQueue(path[1]);return Response.json(queued);}
 if(uploaded.data.target_filter?.source==='UNPAID_UPLOAD'){const queued=await queueUpload(db,path[1]);kickQueue(path[1]);return Response.json(queued);}const queued=await db.rpc('queue_campaign',{campaign:path[1],allow_resend:input.allow_resend});if(queued.error)throw queued.error;const [campaign,deliveries]=await Promise.all([db.from('campaigns').select('target_filter').eq('id',path[1]).single(),db.from('message_deliveries').select('id',{count:'exact',head:true}).eq('campaign_id',path[1])]);if(campaign.error)throw campaign.error;if(deliveries.error)throw deliveries.error;const count=deliveries.count??0;if(count===0){const cancelled=await db.from('campaigns').update({status:'CANCELLED'}).eq('id',path[1]).eq('status','QUEUED');if(cancelled.error)throw cancelled.error;}kickQueue(path[1]);return Response.json(queueResult(campaign.data.target_filter?.ids?.length??0,count));}
if(path[0]==='campaigns'&&['cancel','delete'].includes(path[2])&&req.method==='POST'){
 z.object({confirmed:z.literal(true)}).parse(body);const id=z.string().uuid().parse(path[1]);
 await stopCampaign(db,id,path[2]==='delete');
 return Response.json({ok:true});
}
if(path[0]==='campaigns'&&path[2]==='results'&&req.method==='GET'){
 const id=z.string().uuid().parse(path[1]);const found=await db.from('campaigns').select('id,title,status,created_at,target_filter').eq('id',id).neq('status','DELETED').maybeSingle();
 if(found.error)throw found.error;if(!found.data)return Response.json({error:'This message history was deleted or could not be found.'},{status:404});
 const rows=await readAllPages(async offset=>{const r=await db.from('message_deliveries').select('id,status,recipient_phone,rendered_message,last_error,sent_at,provider_message_id,delivered_at,read_at,created_at,customers(name,customer_code,cin,area)').eq('campaign_id',id).order('created_at').order('id').range(offset,offset+99);if(r.error)throw r.error;return r.data??[];},100000);
 const {target_filter,...campaign}=found.data;
 const snapshot=new Map<string,{name:string;customer_code:string;cin?:string;area:string}>((target_filter?.rows??[]).map((r:{name:string;customer_code:string;cin?:string;area:string})=>[r.customer_code,{name:r.name,customer_code:r.customer_code,cin:r.cin,area:r.area}]));
 return Response.json({campaign,rows:rows.map(row=>{const contact=Array.isArray(row.customers)?row.customers[0]:row.customers;return {...row,customers:snapshot.has(contact?.customer_code)?{...snapshot.get(contact.customer_code),cin:snapshot.get(contact.customer_code)?.cin||contact?.cin}:contact};})});
}
if(route==='export'){const table=url.searchParams.get('kind')==='customers'?'customers':'monthly_bills';let q=db.from(table).select(table==='customers'?'*':'*,customers(*)');if(table==='monthly_bills')q=q.eq('bill_month',month.parse(url.searchParams.get('month')));const {data,error}=await q;if(error)throw error;const ExcelJS=await import('exceljs');const book=new ExcelJS.Workbook();const sheet=book.addWorksheet('Results');const rows=(data??[]).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,safeCell(typeof v==='object'?JSON.stringify(v):v)])));if(rows.length){sheet.columns=Object.keys(rows[0]).map(key=>({header:key,key,width:24}));sheet.addRows(rows);}return new Response(await book.xlsx.writeBuffer(),{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename=results.xlsx'}});}
if(route==='dashboard'){const [customers,queued,accepted,imports]=await Promise.all([db.from('customers').select('id',{count:'exact',head:true}),db.from('message_deliveries').select('id',{count:'exact',head:true}).in('status',['QUEUED','PROCESSING','SENDING']),db.from('message_deliveries').select('id',{count:'exact',head:true}).in('status',['ACCEPTED','SENT','DELIVERED','READ']),db.from('import_batches').select('*').order('created_at',{ascending:false}).limit(5)]);for(const r of [customers,queued,accepted,imports])if(r.error)throw r.error;return Response.json({total:customers.count,queued:queued.count,accepted:accepted.count,imports:imports.data});}
if(['customers','bills','campaigns'].includes(route)){const page=Math.max(0,Number(url.searchParams.get('page'))||0);let q=db.from(route==='bills'?'monthly_bills':route).select(route==='bills'?'*,customers(*)':route==='campaigns'?'id,title,type,status,bill_month,created_at,updated_at':'*').order('created_at',{ascending:false}).order('id').range(page*50,page*50+49);if(route==='campaigns')q=q.neq('status','DELETED');if(route==='bills'){q=q.eq('bill_month',month.parse(url.searchParams.get('month')));const state=paymentFilter.parse(url.searchParams.get('payment')??'unpaid');if(state==='unpaid')q=q.neq('payment_status','PAID');if(state==='paid')q=q.eq('payment_status','PAID');}return result(q);}
return Response.json({error:'Not found'},{status:404});
}catch(e){const message=e instanceof Error?e.message:'Database request failed';return Response.json({error:message},{status:message==='Unauthorized'?401:message==='Forbidden'?403:400});}}
export {handle as GET,handle as POST,handle as PATCH};
