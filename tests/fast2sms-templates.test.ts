import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {parseApprovedTemplates,mappedTemplate,readApprovedTemplates} from '../lib/fast2sms-templates';
import {templateSettingsSchema} from '../lib/template-master';
import {messagingSettings,prepareSend,sendTemplate} from '../lib/fast2sms';
import {validatedHeader} from '../lib/payment-header';

test('image templates without buttons send each fresh signed link intact in JSON',async t=>{
 const name='1798200000000-banner.jpg';
 const base='https://storage.example.com/'+name+'?token='+'a'.repeat(500)+'%2F%3D&v=';
 let signed=0,posted=0;
 const db={storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:base+(++signed)}})})}} as unknown as SupabaseClient;
 t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(init?.method!=='POST'){
   assert.equal(input,base+signed);
   assert.equal(new Headers(init?.headers).has('authorization'),false);
   if(signed===3)return new Response(null,{status:400});
   return new Response(Uint8Array.of(255,216,255,217),{headers:{'content-type':'image/jpeg'}});
  }
  assert.match(String(input),/\/messages$/);
  const {template}=JSON.parse(String(init.body));
  assert.equal(template.language.code,'ta');
  assert.deepEqual(template.components,[
   {type:'header',parameters:[{type:'image',image:{link:base+(++posted)}}]},
   {type:'body',parameters:[{type:'text',text:'Ravi'}]},
  ]);
  return Response.json({request_id:'mock'});
 });
 const template={id:'57164',label:'notice',language:'ta',imageHeader:true,body:'Hello {{name}}',unpaid:false,gpay:'',link:''};
 const dispatch=async()=>sendTemplate(prepareSend(template,{name:'Ravi',area:''},'919876543210',await validatedHeader(db,name)),2000);
 // Supply a dummy key in isolated test runs.
 const key=process.env.FAST2SMS_API_KEY;
 process.env.FAST2SMS_API_KEY='mock';
 t.after(()=>{if(key===undefined)delete process.env.FAST2SMS_API_KEY;else process.env.FAST2SMS_API_KEY=key;});
 assert.equal(await dispatch(),'mock');
 assert.equal(await dispatch(),'mock');
 await assert.rejects(dispatch(),/not accessible/);
 assert.equal(posted,2);
});

const approved={
 message_id:42,template_id:'999',template_name:'balance_notice',language:'en',status:'Approved',
 components:[
  {type:'HEADER',format:'IMAGE'},
  {type:'BODY',text:'Hello {{1}}, pay {{2}}.'},
  {type:'BUTTONS',buttons:[{type:'PAYMENT_REQUEST'}]},
 ],
};
function response(templates:unknown[]){
 return {success:true,data:[{phone_number_id:123,templates},{phone_number_id:456,templates:[{...approved,message_id:500}]}]};
}

test('only approved Fast2SMS message IDs for the selected number can be configured',()=>{
 const items=parseApprovedTemplates(response([approved,{...approved,message_id:41,status:'Pending'},{...approved,message_id:43,phone_number_id:'456'}]),'123');
 assert.deepEqual(items.map(item=>item.id),['42']);
 const [source]=items;
 assert.equal(source.active,false);
 assert.deepEqual(source.fields,['','']);
 const mapping={id:'42',fields:['name','amount'],unpaid:true,active:true};
 assert.equal(templateSettingsSchema.safeParse({...mapping,body:'unapproved'}).success,false);
 assert.equal(templateSettingsSchema.safeParse({...mapping,label:'manual'}).success,false);
 assert.throws(()=>mappedTemplate(source,{...mapping,fields:['name']}));
 assert.throws(()=>mappedTemplate(source,{...mapping,fields:['name','unknown']}));
 assert.equal(mappedTemplate(source,mapping).body,'Hello {{name}}, pay {{amount}}.');
 const [unsupported]=parseApprovedTemplates(response([{...approved,components:[{type:'BODY',text:'Hello {{2}}'}]}]),'123');
 assert.ok(unsupported.issue);
 assert.throws(()=>mappedTemplate(unsupported,{...mapping,fields:['name']}));
});

test('approved content replaces saved text and drives payment requests through the queue send adapter',async()=>{
 const original=globalThis.fetch;
 const oldKey=process.env.FAST2SMS_API_KEY,oldPhone=process.env.FAST2SMS_PHONE_NUMBER_ID;
 process.env.FAST2SMS_API_KEY='test-only';
 process.env.FAST2SMS_PHONE_NUMBER_ID='123';
 const rows=[{id:'42',label:'Old',body:'Old {{name}} {{amount}}',unpaid:true,active:true},{id:'99',label:'Removed',body:'Stale',unpaid:false,active:true}];
 const db={from:()=>({select:()=>({order:()=>({order:()=>({data:rows,error:null})})})})} as unknown as SupabaseClient;
 let deliveries=0;
 globalThis.fetch=async(input,init)=>{
  if(init?.method==='POST'){
   deliveries++;
   const {template}=JSON.parse(String(init.body));
   assert.equal(template.name,approved.template_name);
   assert.equal(template.language.code,'en');
   assert.deepEqual(template.components.map((part:{type:string})=>part.type),['header','body','button']);
   return Response.json({request_id:'mock'});
  }
  const url=new URL(String(input));
  assert.equal(url.searchParams.get('type'),'template');
  assert.equal(url.searchParams.get('phone_number_id'),'123');
  assert.equal(new Headers(init?.headers).get('Authorization'),'test-only');
  return Response.json(response([approved]));
 };
 try{
  const master=await readApprovedTemplates(db);
  const {templates}=messagingSettings({gpay:'9876543210',link:'https://example.com/pay'},master);
  assert.deepEqual(templates.map(item=>item.id),['42']);
  const request=prepareSend(templates[0],{name:'Ravi',area:'',unpaid_amount:125},'919876543210','https://example.com/banner');
  assert.equal(request.message,'Hello Ravi, pay 125.');
  assert.deepEqual(request.parameters,['Ravi','125']);
  assert.equal(await sendTemplate(request,2000),'mock');
  assert.equal(deliveries,1);
  rows[0].body='Old {{name}}';
  assert.deepEqual(await readApprovedTemplates(db),[]);
  globalThis.fetch=async()=>new Response(null,{status:403});
  await assert.rejects(readApprovedTemplates(db),/Fast2SMS/);
 }finally{
  globalThis.fetch=original;
  if(oldKey===undefined)delete process.env.FAST2SMS_API_KEY;else process.env.FAST2SMS_API_KEY=oldKey;
  if(oldPhone===undefined)delete process.env.FAST2SMS_PHONE_NUMBER_ID;else process.env.FAST2SMS_PHONE_NUMBER_ID=oldPhone;
 }
});

test('receipt data is available only for receipts and uses the provider text',()=>{
 const [item]=parseApprovedTemplates(response([{...approved,components:[{type:'BODY',text:'Received {{1}}'}]}]),'123');
 const mapping={fields:['paid_amount'],unpaid:false,active:true};
 const saved=mappedTemplate(item,mapping);
 assert.throws(()=>mappedTemplate(item,{...mapping,unpaid:true}));
 const [receipt]=messagingSettings(undefined,[saved]).templates;
 assert.equal(receipt.receipt,true);
 assert.equal(prepareSend(receipt,{name:'Ravi',area:'',paid_amount:'125.50'},'919876543210').message,'Received 125.50');
});
