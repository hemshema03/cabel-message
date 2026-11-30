import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import {canSendCampaign,filterDeliveries,notSentDeliveries,orderDeliveries,type DeliveryResult} from '../lib/message-history';
import {stopCampaign} from '../lib/stop-campaign';

test('recipient search and filters combine across the whole campaign',()=>{
 const rows:DeliveryResult[]=Array.from({length:1100},(_,i)=>({id:String(i),status:i===1099?'FAILED':'ACCEPTED',recipient_phone:`91987654${i}`,rendered_message:'Reminder',last_error:null,sent_at:null,created_at:'2026-11-19',customers:{name:`Customer ${i}`,customer_code:`STB-${i}`,area:i===1099?'North':'South'}}));
 assert.equal(filterDeliveries(rows,'stb-1099','FAILED','North')[0].id,'1099');
 assert.equal(filterDeliveries(rows,'stb-1099','ACCEPTED','North').length,0);
 assert.equal(filterDeliveries(rows,'919876541099','','')[0].id,'1099');
 assert.equal(filterDeliveries(rows,'','','').length,1100);
});
test('orders recipients by customer ID and exports only messages not confirmed sent',()=>{
 const base:DeliveryResult={id:'',status:'',recipient_phone:'',rendered_message:'',last_error:null,sent_at:null,created_at:'',customers:null};
 const row=(id:string,status:string,customer_code:string|null):DeliveryResult=>({...base,id,status,customers:customer_code?{name:'Customer',customer_code,area:''}:null});
 const rows=[row('a','FAILED','A10'),row('b','SENT','A2'),row('c','UNKNOWN','A3'),row('d','DELIVERED','A1'),row('e','READ','A4'),row('f','QUEUED',null),row('g','ACCEPTED','A5')];
 assert.deepEqual(orderDeliveries(rows).map(r=>r.id),['d','b','c','e','g','a','f']);
 assert.deepEqual(notSentDeliveries(rows).map(r=>r.id),['c','a','f']);
});
test('worker sends only active queues, never stopped or deleted campaigns',()=>{
 assert.equal(canSendCampaign('QUEUED'),true);assert.equal(canSendCampaign('RUNNING'),true);
 for(const status of ['CANCELLED','DELETED','DRAFT','COMPLETED'])assert.equal(canSendCampaign(status),false);
});
test('stopping skips only waiting deliveries; deleting cannot be undone by a later stop',async()=>{
 const campaign={id:'one',status:'QUEUED'};const deliveries=[{campaign_id:'one',status:'QUEUED'},{campaign_id:'one',status:'SENDING'},{campaign_id:'one',status:'ACCEPTED'},{campaign_id:'other',status:'QUEUED'}];
 const db={from(table:string){let changes={};const conditions:((row:Record<string,unknown>)=>boolean)[]=[];const query={update(values:object){changes=values;return query;},eq(key:string,value:unknown){conditions.push(row=>row[key]===value);return query;},neq(key:string,value:unknown){conditions.push(row=>row[key]!==value);return query;},then(resolve:(value:unknown)=>unknown){for(const row of table==='campaigns'?[campaign]:deliveries)if(conditions.every(condition=>condition(row)))Object.assign(row,changes);return Promise.resolve({error:null}).then(resolve);}};return query;}} as unknown as SupabaseClient;
 await stopCampaign(db,'one',false);assert.equal(campaign.status,'CANCELLED');assert.deepEqual(deliveries.map(row=>row.status),['SKIPPED','SENDING','ACCEPTED','QUEUED']);
 await stopCampaign(db,'one',true);await stopCampaign(db,'one',false);assert.equal(campaign.status,'DELETED');
});
