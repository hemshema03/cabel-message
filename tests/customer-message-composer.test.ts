import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import CustomerMessageComposer,{canMessageCustomer} from '@/src/screens/accounts/CustomerMessageComposer';
import type {Account} from '@/lib/customer-profiles';

const customer=(overrides:Partial<Account>={}):Account=>({id:'one',customer_code:'A1',name:'Ravi',phone:'919876543210',area:'North',is_active:true,opted_out:false,monthly_rent:100,channel_fee:0,balance:250,discount:0,profile:{},...overrides});

test('single-page customer messaging shows template, preview and direct queue controls',()=>{
 const client=new QueryClient();
 client.setQueryData(['fast2sms-settings'],{configured:true,missing:[],templates:[{id:'123',label:'Reminder',body:'Hello {{name}} {{amount}}',unpaid:true,gpay:'',link:''}]});
 const rows=[customer(),customer({id:'two',name:'No balance',balance:0})];
 const html=renderToStaticMarkup(createElement(QueryClientProvider,{client},createElement(CustomerMessageComposer,{rows,ready:true})));
 assert.match(html,/WhatsApp template/);assert.match(html,/Preview/);assert.match(html,/Confirm &amp; queue/);
 assert.doesNotMatch(html,/Eligibility|Select all eligible|Deselect all|Review before sending/);
 assert.match(html,/1 selected/);assert.match(html,/No balance/);
 assert.match(html,/<input[^>]*aria-label="Select all customers"[^>]*checked=""/);
});

test('message selection continues excluding ineligible customers',()=>{
 assert.equal(canMessageCustomer(customer(),true),true);
 for(const row of [customer({opted_out:true}),customer({is_active:false}),customer({phone:'bad'}),customer({balance:0})])assert.equal(canMessageCustomer(row,true),false);
 assert.equal(canMessageCustomer(customer({balance:0}),false),true);
});
