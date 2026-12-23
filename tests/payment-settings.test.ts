import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {paymentSettingsSchema,readPaymentSettings,savePaymentSettings} from '../lib/payment-settings';
import {messagingSettings} from '../lib/fast2sms';
const paymentTemplate={id:'51984',label:'Payment request',body:'{{name}} {{amount}} {{gpay}}',unpaid:true,active:true};

test('payment settings persist and populate the approved template',async()=>{
 let stored:Record<string,unknown>|null=null;
 const db={from:()=>({
  upsert:async(value:Record<string,unknown>)=>{stored=value;return {error:null};},
  select:()=>({eq:()=>({maybeSingle:async()=>({data:stored,error:null})})}),
 })} as unknown as SupabaseClient;
 const input={gpay:'9876543210',link:'https://example.com/pay?a=1&b=2'};
 await savePaymentSettings(db,input);
 assert.deepEqual(await readPaymentSettings(db),input);
 const template=messagingSettings(input,[paymentTemplate]).templates.find(item=>item.id==='51984');
 assert.equal(template?.gpay,input.gpay);
 assert.equal(template?.link,input.link);
});

test('previous storage settings migrate without overwriting a concurrent save',async()=>{
 const old={gpay:'9876543210',link:'https://example.com/old'};
 const current={gpay:'9876543211',link:'https://example.com/new'};
 let stored:typeof current|null=null;
 const db={from:()=>({
  select:()=>({eq:()=>({maybeSingle:async()=>({data:stored,error:null}),single:async()=>({data:stored,error:null})})}),
  upsert:async(_value:unknown,options:{ignoreDuplicates:boolean})=>{assert.equal(options.ignoreDuplicates,true);stored=current;return {error:null};},
 }),storage:{from:()=>({download:async()=>({data:new Blob([JSON.stringify(old)]),error:null})})}} as unknown as SupabaseClient;
 assert.deepEqual(await readPaymentSettings(db),current);
});

test('environment payment details are not used',()=>{
 const previousGpay=process.env.GPAY_NUMBER,previousLink=process.env.PAYMENT_LINK;
 process.env.GPAY_NUMBER='9876543210';process.env.PAYMENT_LINK='https://example.com/pay';
 try{assert.equal(messagingSettings(undefined,[paymentTemplate]).templates.some(item=>item.id==='51984'),false);}
 finally{
  if(previousGpay===undefined)delete process.env.GPAY_NUMBER;else process.env.GPAY_NUMBER=previousGpay;
  if(previousLink===undefined)delete process.env.PAYMENT_LINK;else process.env.PAYMENT_LINK=previousLink;
 }
});

test('payment settings reject invalid numbers and unsafe links',()=>{
 for(const input of [
  {gpay:'123',link:'https://example.com'},
  {gpay:'9876543210',link:'http://example.com'},
  {gpay:'9876543210',link:'https://user:password@example.com'},
  {gpay:'9876543210',link:'https://example.com/a|b'},
 ])assert.equal(paymentSettingsSchema.safeParse(input).success,false);
});
