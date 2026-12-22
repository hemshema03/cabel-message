import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {paymentSettingsSchema,readPaymentSettings,savePaymentSettings} from '../lib/payment-settings';
import {messagingSettings} from '../lib/fast2sms';

test('payment settings persist and populate the approved template',async()=>{
 let stored='';
 const db={storage:{getBucket:async()=>({data:{}}),from:()=>({
  upload:async(_path:string,body:string)=>{stored=body;return {error:null};},
  download:async()=>({data:new Blob([stored]),error:null}),
 })}} as unknown as SupabaseClient;
 const input={gpay:'9876543210',link:'https://example.com/pay?a=1&b=2'};
 await savePaymentSettings(db,input);
 assert.deepEqual(await readPaymentSettings(db),input);
 const template=messagingSettings(input).templates.find(item=>item.id==='51984');
 assert.equal(template?.gpay,input.gpay);
 assert.equal(template?.link,input.link);
});

test('payment settings reject invalid numbers and unsafe links',()=>{
 for(const input of [
  {gpay:'123',link:'https://example.com'},
  {gpay:'9876543210',link:'http://example.com'},
  {gpay:'9876543210',link:'https://user:password@example.com'},
  {gpay:'9876543210',link:'https://example.com/a|b'},
 ])assert.equal(paymentSettingsSchema.safeParse(input).success,false);
});
