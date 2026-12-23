import {test} from 'node:test';
import assert from 'node:assert/strict';
import {templateMasterSchema} from '../lib/template-master';
import {messagingSettings,prepareSend} from '../lib/fast2sms';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('master templates render variables in order and can be disabled',()=>{
 const entry=templateMasterSchema.parse({id:'12345',label:'Update',body:'Hello {{name}}, {{area}} is restored.',unpaid:false,active:true});
 const template=messagingSettings(undefined,[entry]).templates.find(item=>item.id===entry.id);
 assert.ok(template);
 assert.deepEqual(prepareSend(template,{name:'Ravi',area:'North'},'919876543210').parameters,['Ravi','North']);
 assert.equal(messagingSettings(undefined,[{...entry,active:false}]).templates.some(item=>item.id===entry.id),false);
});

test('template master rejects invalid fields and reserved IDs',()=>{
 const base={id:'12345',label:'Update',body:'Hello {{name}}',unpaid:false,active:true};
 for(const changes of [{id:'abc'},{body:'Hello {{unknown}}'},{body:'Balance {{amount}}'}])
  assert.equal(templateMasterSchema.safeParse({...base,...changes}).success,false);
 assert.equal(templateMasterSchema.safeParse({...base,body:'Balance {{amount}}',unpaid:true}).success,true);
});

test('customer details are mapped into template variables in order',()=>{
 const entry=templateMasterSchema.parse({id:'12345',label:'Details',body:'{{name}} {{customer_code}} {{phone}}',unpaid:false,active:true});
 const template=messagingSettings(undefined,[entry]).templates.find(item=>item.id===entry.id);
 assert.ok(template);
 const request=prepareSend(template,{name:'Ravi',area:'',customer_code:'A-12',phone:'919876543210'},'919876543210');
 assert.deepEqual(request.parameters,['Ravi','A-12','919876543210']);
 assert.throws(()=>prepareSend(template,{name:'Ravi',area:'',phone:'919876543210'},'919876543210'),/Missing or invalid template variable/);
 assert.equal(templateMasterSchema.safeParse({...entry,body:'{{cin}}'}).success,false);
 assert.equal(messagingSettings(undefined,[{...entry,body:'{{cin}}'}]).templates.some(item=>item.id===entry.id),false);
});

test('migration moves the payment request into the database with its required parameters',async()=>{
 const db=new PGlite();
 try{
  await db.exec('create role anon; create role authenticated; create role service_role;');
  await db.exec(readFileSync('supabase/migrations/0014_message_template_master.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/0015_move_payment_template_to_master.sql','utf8'));
  const {rows}=await db.query('select id,label,body,unpaid,active from message_template_master');
  const entry=templateMasterSchema.parse(rows[0]);
  assert.equal(entry.id,'51984');
  const template=messagingSettings({gpay:'9876543210',link:'https://example.com/pay'},[entry]).templates.find(item=>item.id===entry.id);
  assert.ok(template?.imageHeader&&template.paymentButton);
  assert.deepEqual(prepareSend(template,{name:'Ravi',area:'',unpaid_amount:250},'919876543210','https://example.com/header').parameters,['Ravi','250','9876543210']);
  assert.equal(messagingSettings({gpay:'9876543210',link:'https://example.com/pay'},[{...entry,active:false}]).templates.some(item=>item.id==='51984'),false);
  assert.equal(templateMasterSchema.safeParse({...entry,body:'{{amount}} {{name}} {{gpay}}'}).success,false);
 }finally{await db.close();}
});

test('master entries take precedence over old environment templates, including inactive entries',()=>{
 const previous=process.env.FAST2SMS_EXTRA_TEMPLATES;
 process.env.FAST2SMS_EXTRA_TEMPLATES=JSON.stringify([{id:'12345',label:'Old',body:'Hi {{name}}',unpaid:false}]);
 try{
  const entry=templateMasterSchema.parse({id:'12345',label:'New',body:'Hello {{name}}',unpaid:false,active:true});
  assert.equal(messagingSettings(undefined,[entry]).templates.find(item=>item.id==='12345')?.label,'New');
  assert.equal(messagingSettings(undefined,[{...entry,active:false}]).templates.some(item=>item.id==='12345'),false);
 }finally{if(previous===undefined)delete process.env.FAST2SMS_EXTRA_TEMPLATES;else process.env.FAST2SMS_EXTRA_TEMPLATES=previous;}
});
