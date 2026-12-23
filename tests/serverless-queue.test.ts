import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type {SupabaseClient} from '@supabase/supabase-js';
import {processQueue} from '../lib/queue';
import {Fast2SmsError,approvedTemplate,prepareSend,sendTemplate} from '../lib/fast2sms';
import {equalSecret} from '../lib/queue-security';
import {POST as processPost} from '../app/api/queue/process/route';
import {POST as webhookPost} from '../app/api/fast2sms/webhook/route';
import {sendDelayMs} from '../lib/queue-config';
import {QUEUE_BUDGET_MS,sendTimeoutBefore,PROVIDER_SEND_TIMEOUT_MS,canClaimBefore,FINALIZE_RESERVE_MS} from '../lib/queue-timing';
import {queueCycle} from '../lib/queue-cycle';

Object.assign(process.env,{
 FAST2SMS_API_KEY:'test-secret',FAST2SMS_PHONE_NUMBER_ID:'123',FAST2SMS_PAYMENT_MESSAGE_ID:'42',FAST2SMS_PLAIN_MESSAGE_ID:'44',FAST2SMS_RECEIPT_MESSAGE_ID:'51981',FAST2SMS_PAYMENT_APPROVED:'true',FAST2SMS_PLAIN_APPROVED:'true',
 GPAY_NUMBER:'9876543210',PAYMENT_LINK:'https://example.com/pay?a=1&b=2',
 FAST2SMS_EXTRA_TEMPLATES:JSON.stringify([{id:'43',label:'Service',unpaid:false,body:'Hi {{name}}'}]),
 QUEUE_SECRET:'test-only',FAST2SMS_WEBHOOK_SECRET:'hook-test',
});

test('SEND_DELAY_MS validates configured pacing without extra environment variables',()=>{
 assert.equal(sendDelayMs('5000'),5000);assert.equal(sendDelayMs('1750'),1750);assert.equal(sendDelayMs('0'),0);
 for(const value of ['-1','NaN','1.5','60001'])assert.throws(()=>sendDelayMs(value));
});

test('browser continuation discovers existing queues, awaits batches and leaves idle queues alone',async()=>{
 const calls:{path:string;method:string}[]=[];
 let pending=false;
 const request:typeof fetch=async(input,init)=>{calls.push({path:String(input),method:init?.method??'GET'});return Response.json(init?.method==='POST'?{processed:1}:{pending});};
 assert.equal(await queueCycle(request),false);assert.equal(calls.length,1);
 pending=true;assert.equal(await queueCycle(request),true);
 assert.deepEqual(calls.map(c=>c.method),['GET','GET','POST']);
 await assert.rejects(queueCycle(async()=>new Response(null,{status:401})));
});

test('processor bounds batches, saves IDs, holds uncertain sends, and releases lease',async()=>{
 for(const mode of ['success','timeout','rejected','missing-id','save-failure','busy','stopped','legacy','changed']){
  const calls:{name:string;args:Record<string,unknown>}[]=[];let claims=0,sends=0;
  const db={async rpc(name:string,args:Record<string,unknown>){calls.push({name,args});
   if(name==='acquire_queue')return {data:mode!=='busy'};
   if(name==='claim_queue')return {data:claims++<7?[{id:'delivery',campaign_id:'campaign',recipient_phone:'919876543210',rendered_message:mode==='changed'?'Edited':'Hi Mock',template_data:mode==='legacy'?null:{id:'43',unpaid:false,name:'Mock',area:''}}]:[]};
   if(name==='begin_queue_send')return {data:mode!=='stopped'};
   if(name==='finish_queue'&&mode==='save-failure')return {error:{code:'MOCK_FAILURE'}};
   return {data:null};
  },from:()=>({select:()=>({eq:()=>({single:async()=>({data:{target_filter:{}}})})})})} as unknown as SupabaseClient;
  const send=async()=>{sends++;
   if(mode==='timeout')throw new Error('Mock timeout');if(mode==='rejected')throw new Fast2SmsError(400);
   return mode==='missing-id'?'':'mock-message-id';
  };
  const run=processQueue(db,{send,pause:async()=>{},paymentSettings:{gpay:'9876543210',link:'https://example.com/pay?a=1&b=2'},masterTemplates:[{id:'43',label:'Service',unpaid:false,body:'Hi {{name}}',active:true}]});
  if(mode==='save-failure')await assert.rejects(run);else await run;
  assert.ok(sends<=5);if(mode==='stopped'||mode==='busy')assert.equal(sends,0);
  if(mode!=='busy')assert.equal(calls.at(-1)?.name,'release_queue');
  const finish=calls.find(c=>c.name==='finish_queue');
  const begin=calls.find(c=>c.name==='begin_queue_send');
  if(begin)assert.equal(begin.args.delay_ms,sendDelayMs());
  if(mode==='success')assert.equal(finish?.args.message_id,'mock-message-id');
  if(mode==='timeout'||mode==='missing-id')assert.equal(finish?.args.outcome,'UNKNOWN');
  if(mode==='legacy'||mode==='changed'){
   assert.equal(sends,0);
   assert.equal(begin,undefined);
   assert.equal(finish?.args.outcome,'FAILED');
  }
  if(mode==='rejected')assert.equal(finish?.args.outcome,'FAILED');
 }
});

test('API rejects invalid queue credentials and missing or invalid webhook credentials',async()=>{
 assert.equal((await processPost(new Request('http://localhost/api/queue/process',{method:'POST',headers:{authorization:'Bearer wrong'},body:'{}'}))).status,401);
 assert.equal((await processPost(new Request('http://localhost/api/queue/process',{method:'POST',headers:{authorization:'Bearer test-only'},body:'{"campaignId":"bad"}'}))).status,400);
 assert.equal((await webhookPost(new Request('http://localhost/api/fast2sms/webhook',{method:'POST',body:'{}'}))).status,401);
 const raw=JSON.stringify({request_id:'mock',phone_number_id:'wrong',status:'delivered'});
 assert.ok(equalSecret('test-only','test-only'));assert.ok(!equalSecret('',''));
 assert.equal((await webhookPost(new Request('http://localhost/api/fast2sms/webhook?token=wrong',{method:'POST',body:raw}))).status,401);
 assert.equal((await webhookPost(new Request('http://localhost/api/fast2sms/webhook?token=hook-test',{method:'POST',body:raw}))).status,200);
});

test('authenticated API and authenticated acknowledgement use only mocked database HTTP',async()=>{
 const original=globalThis.fetch;
 const oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://mock.invalid';process.env.SUPABASE_SERVICE_ROLE_KEY='mock-service-key';
 const requests:string[]=[];
 globalThis.fetch=async(input)=>{
  const url=String(input);requests.push(url);
  if(url.endsWith('/rpc/acquire_queue'))return Response.json(false);
  if(url.endsWith('/rpc/record_delivery_ack'))return Response.json(null);
  throw new Error('Unexpected mocked request');
 };
 try{
  const result=await processPost(new Request('http://localhost/api/queue/process',{method:'POST',headers:{authorization:'Bearer test-only'},body:'{}'}));
  assert.equal(result.status,200);assert.deepEqual(await result.json(),{busy:true,processed:0});
  const raw=JSON.stringify({request_id:'mock-id',phone_number_id:'123',status:'delivered'});
   const ack=await webhookPost(new Request('http://localhost/api/fast2sms/webhook?token=hook-test',{method:'POST',body:raw}));
  assert.equal(ack.status,200);assert.equal(requests.length,2);
 }finally{globalThis.fetch=original;process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;process.env.SUPABASE_SERVICE_ROLE_KEY=oldKey;}
});

test('real PostgreSQL migration: claims, interrupted recovery, stop, acknowledgements, permissions',async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select null::uuid$$;");
  await db.exec(readFileSync('supabase/migrations/0001_initial.sql','utf8').replace('create extension if not exists pgcrypto;',''));
  await db.exec(readFileSync('supabase/migrations/0002_serverless_queue.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/0003_queue_continuation.sql','utf8'));
  for(const file of ['0004_customer_cin','0005_customer_accounts','0006_street_master','0007_rename_collection_agent','0008_edit_priced_masters','0009_customer_discounts']){
   await db.exec(readFileSync('supabase/migrations/'+file+'.sql','utf8').split('create extension if not exists pg_cron;')[0]);
  }
  await db.exec(readFileSync('supabase/migrations/0010_fast2sms.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/0011_payment_receipts.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/0016_customer_template_fields.sql','utf8'));
  const q=async(sql:string)=>(await db.query<Record<string,unknown>>(sql)).rows;
  assert.equal((await q('select queue_pending() as pending'))[0].pending,false);
  await db.exec("insert into customers(id,customer_code,name,phone) values('00000000-0000-0000-0000-000000000001','mock','Mock','19999999999');insert into campaigns(id,title,type,template,status) values('00000000-0000-0000-0000-000000000002','Mock','CUSTOM','Mock','QUEUED');insert into message_deliveries(id,customer_id,campaign_id) values('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002');");
  const owner="'00000000-0000-0000-0000-000000000004'",delivery="'00000000-0000-0000-0000-000000000003'";
  assert.equal((await q('select queue_pending() as pending'))[0].pending,true);
  assert.equal((await q(`select acquire_queue(${owner}) as ok`))[0].ok,true);
  assert.equal((await q("select acquire_queue('00000000-0000-0000-0000-000000000005') as ok"))[0].ok,false);
  assert.equal((await q(`select * from claim_queue(${owner})`)).length,1);
  assert.equal((await q(`select * from claim_queue(${owner})`)).length,0);
  await db.exec("update message_deliveries set claimed_at=now()-interval '2 minutes';select recover_queue();");
  assert.equal((await q('select status from message_deliveries'))[0].status,'QUEUED');
  await q(`select * from claim_queue(${owner})`);
  assert.equal((await q(`select begin_queue_send(${owner},${delivery},1750) as ok`))[0].ok,true);
  const pacing=Number((await q('select extract(epoch from (next_send_at-now()))*1000 as delay from queue_lease'))[0].delay);
  assert.ok(pacing>1000&&pacing<=1750);
  assert.equal((await q(`select * from claim_queue(${owner})`)).length,0);
  await db.exec("update message_deliveries set claimed_at=now()-interval '2 minutes';select recover_queue();");
  assert.equal((await q('select status from message_deliveries'))[0].status,'UNKNOWN');
  assert.equal((await q(`select * from claim_queue(${owner})`)).length,0);
  await db.exec('select settle_queue();');
  assert.equal((await q('select status from campaigns'))[0].status,'NEEDS_REVIEW');
  assert.equal((await q('select queue_pending() as pending'))[0].pending,false);
  // Fixture reset only: simulate a successful in-flight send with an early webhook.
  await db.exec(`update message_deliveries set status='PROCESSING',claim_token=${owner};select record_delivery_ack('default','mock-id',3);select finish_queue(${owner},${delivery},'SENT','mock-id');select record_delivery_ack('default','mock-id',1);select record_delivery_ack('default','mock-id',2);`);
  const row=(await q('select * from message_deliveries'))[0];assert.equal(row.status,'READ');assert.ok(row.sent_at);assert.ok(row.delivered_at);assert.ok(row.read_at);
  await db.exec(`update message_deliveries set status='PROCESSING',claim_token=${owner};update campaigns set status='CANCELLED';`);
  assert.equal((await q(`select begin_queue_send(${owner},${delivery}) as ok`))[0].ok,false);
  assert.equal((await q('select status from message_deliveries'))[0].status,'SKIPPED');
  assert.equal((await q("select has_function_privilege('authenticated','claim_queue(uuid,uuid)','execute') as ok"))[0].ok,false);
  await assert.rejects(db.query('select * from claim_delivery()'));
  await db.exec(`
   insert into monthly_bills(customer_id,bill_month,unpaid_amount)
    select id,'2026-12',450.50 from customers;
   insert into campaigns(id,title,type,bill_month,template,target_filter)
    values('00000000-0000-0000-0000-000000000008','Test','PAYMENT_REMINDER','2026-12','{{name}} owes {{amount}}','{"message_id":"42"}');
   select queue_campaign('00000000-0000-0000-0000-000000000008');
  `);
  const [bill]=await q('select template_data,rendered_message from message_deliveries where monthly_bill_id is not null');
  assert.equal(bill.rendered_message,'Mock owes 450.5');
  await db.exec(`
   insert into campaigns(id,title,type,template,target_filter)
    values('00000000-0000-0000-0000-000000000009','Receipt','PAYMENT_RECEIPT','amount: {{paid_amount}}','{"message_id":"51981","paid_amount":"1100.12","ids":["00000000-0000-0000-0000-000000000001"]}');
   select queue_campaign('00000000-0000-0000-0000-000000000009');
  `);
  const [receipt]=await q("select template_data,rendered_message from message_deliveries where template_data->>'receipt'='true'");
  assert.equal(receipt.rendered_message,'amount: 1100.12');
  assert.deepEqual(receipt.template_data,{id:'51981',receipt:true,unpaid:false,name:'Mock',area:'',customer_code:'mock',cin:'',phone:'19999999999',unpaid_amount:null,paid_amount:'1100.12'});
  assert.deepEqual(bill.template_data,{id:'42',unpaid:true,name:'Mock',area:'',customer_code:'mock',cin:'',phone:'19999999999',unpaid_amount:450.5});
  await db.exec(`update customers set cin='000123';
   insert into campaigns(id,title,type,template,target_filter) values('00000000-0000-0000-0000-000000000010','Details','CUSTOM','{{customer_code}} {{cin}} {{phone}}','{"message_id":"43"}');
   select queue_campaign('00000000-0000-0000-0000-000000000010');`);
  const [details]=await q("select template_data,rendered_message from message_deliveries where campaign_id='00000000-0000-0000-0000-000000000010'");
  assert.equal(details.rendered_message,'mock 000123 19999999999');
  assert.equal((details.template_data as Record<string,unknown>).cin,'000123');
  await db.exec(readFileSync('supabase/migrations/0014_message_template_master.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/0015_move_payment_template_to_master.sql','utf8'));
  await db.exec(`insert into message_template_master(id,label,body,unpaid,active) values('12345','Old','{{cin}}',false,true);
   update customers set profile='{"cin":"000123","status":"Active"}';
   update campaigns set target_filter=target_filter||'{"rows":[{"customer_code":"mock","cin":"000123"}]}'::jsonb where id='00000000-0000-0000-0000-000000000010';`);
  await db.exec(readFileSync('supabase/migrations/0017_remove_customer_cin.sql','utf8'));
  assert.equal((await q("select column_name from information_schema.columns where table_schema='public' and table_name='customers' and column_name='cin'")).length,0);
  assert.equal((await q('select profile ? \'cin\' as present from customers'))[0].present,false);
  assert.equal((await q("select active from message_template_master where id='12345'"))[0].active,false);
  assert.equal((await q("select template_data ? 'cin' as present from message_deliveries where campaign_id='00000000-0000-0000-0000-000000000010'"))[0].present,false);
  assert.equal((await q("select (target_filter->'rows'->0) ? 'cin' as present from campaigns where id='00000000-0000-0000-0000-000000000010'"))[0].present,false);
  await db.exec(`insert into campaigns(id,title,type,template,target_filter) values('00000000-0000-0000-0000-000000000011','New','CUSTOM','{{customer_code}} {{phone}}','{"message_id":"43"}');
   select queue_campaign('00000000-0000-0000-0000-000000000011');`);
  assert.equal((await q("select rendered_message from message_deliveries where campaign_id='00000000-0000-0000-0000-000000000011'"))[0].rendered_message,'mock 19999999999');
  const updated={customer_code:'mock',name:'Updated',phone:'19999999999',area:'',profile:{status:'Active',channels:[]},is_active:true,monthly_rent:0,balance:0,discount:0};
  await db.query('select save_customer_profiles($1::jsonb,$2::uuid)',[JSON.stringify([updated]),'00000000-0000-0000-0000-000000000001']);
  assert.equal((await q('select name from customers'))[0].name,'Updated');
 }finally{await db.close();}
});

test('queue budgets cap slow sends and leave final writes inside the 60s function and 90s lease',async t=>{
 const started=1000,deadline=started+QUEUE_BUDGET_MS;
 assert.ok(QUEUE_BUDGET_MS<60_000&&QUEUE_BUDGET_MS<90_000);
 assert.equal(sendTimeoutBefore(deadline,started),PROVIDER_SEND_TIMEOUT_MS);
 assert.equal(sendTimeoutBefore(deadline,deadline-35_000),20_000);
 assert.ok(canClaimBefore(deadline,deadline-45_000));assert.ok(!canClaimBefore(deadline,deadline-44_999));
 assert.equal(deadline-35_000+sendTimeoutBefore(deadline,deadline-35_000)+FINALIZE_RESERVE_MS,deadline);
 t.mock.method(console,'info',()=>{});
 const db={rpc:()=>{throw new Error('Must not claim when deadline is exhausted');}} as unknown as SupabaseClient;
 assert.deepEqual(await processQueue(db,{deadline:Date.now()+10_000}),{busy:false,processed:0});
});

test('removed reminders are unavailable',()=>{assert.throws(()=>approvedTemplate('42',true));assert.throws(()=>approvedTemplate('44',true));});

test('51984 uses a signed image and exactly three approved body parameters',async()=>{
 const template=approvedTemplate('51984',true,false,{gpay:'9876543210',link:'https://example.com/pay?a=1&b=2'},[{id:'51984',label:'Payment request',body:'அன்பார்ந்த {{name}}, ₹{{amount}} GPay: {{gpay}}',unpaid:true,active:true}]);
 const contact={name:'Santhosh',area:'',unpaid_amount:250};
 const media='https://example.com/header.jpg?token=a&b=2';
 assert.throws(()=>prepareSend(template,contact,'919876543210'));
 const request=prepareSend(template,contact,'919876543210',media);
 assert.ok(request.message.includes('அன்பார்ந்த Santhosh'));
 assert.ok(request.message.includes('₹250'));
 assert.deepEqual(request.parameters,['Santhosh','250','9876543210']);
 const original=globalThis.fetch;
 globalThis.fetch=async (input,init)=>{
  assert.match(String(input),/\/v26\.0\/123\/messages$/);
  assert.equal(init?.method,'POST');
  const payload=JSON.parse(String(init?.body));
  assert.equal(payload.template.name,'payment_request');
  assert.equal(payload.template.language.code,'ta');
  assert.equal(payload.template.components[0].parameters[0].image.link,media);
  assert.deepEqual(payload.template.components[1].parameters.map((p:{text:string})=>p.text),['Santhosh','250','9876543210']);
  assert.equal(payload.template.components[2].sub_type,'payment_request');
  assert.equal(payload.template.components[2].parameters[0].action.payment_request.payment_setting.payment_link.uri,'https://example.com/pay?a=1&b=2');
  return Response.json({request_id:'mock-51984'});
 };
 try{assert.equal(await sendTemplate(request,2000),'mock-51984');}finally{globalThis.fetch=original;}

});
