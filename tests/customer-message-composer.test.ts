import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import CustomerMessageComposer,{canMessageCustomer} from '@/src/screens/accounts/CustomerMessageComposer';
import {selectedAccountsForMessage} from '@/lib/message-selection';
import {applyRecipientSelection,toggleRecipientSelection} from '@/lib/recipient-selection';
import type {Account} from '@/lib/customer-profiles';
const customer=(overrides:Partial<Account>={}):Account=>({id:'one',customer_code:'A1',name:'Ravi',phone:'919876543210',area:'North',is_active:true,opted_out:false,monthly_rent:100,channel_fee:0,balance:250,discount:0,profile:{},...overrides});
test('customer messaging shows the selected group, preview and a closed confirmation dialog',()=>{
 const client=new QueryClient();client.setQueryData(['fast2sms-settings'],{configured:true,missing:[],templates:[{id:'123',label:'Reminder',body:'Hello {{name}} {{amount}}',unpaid:true,gpay:'',link:''}]});
 const rows=[customer(),customer({id:'two',name:'No balance',balance:0})];
 const html=renderToStaticMarkup(createElement(QueryClientProvider,{client},createElement(CustomerMessageComposer,{rows,ready:true})));
 assert.match(html,/Selected customers/);assert.match(html,/WhatsApp template/);assert.match(html,/Message preview/);assert.match(html,/Hello Ravi 250/);
 assert.match(html,/Select all eligible/);assert.match(html,/Deselect all/);assert.match(html,/Review &amp; send/);
 assert.match(html,/<dialog class="whatsapp-confirm"/);assert.doesNotMatch(html,/<dialog[^>]*\sopen/);
 assert.match(html,/2 selected/);assert.match(html,/No balance/);assert.match(html,/aria-label="Send to No balance" checked/);assert.match(html,/Payment reminders cannot be sent to customers with a ₹0 outstanding balance/);
});
test('message selection uses only customer IDs passed from the customer list',()=>{
 const rows=[customer(),customer({id:'two',name:'Zero balance',balance:0}),customer({id:'three',name:'Other'})];
 assert.deepEqual(selectedAccountsForMessage(rows,['two']).map(row=>row.id),['two']);
 assert.deepEqual(selectedAccountsForMessage(rows,[]),[]);
 assert.deepEqual(selectedAccountsForMessage(rows,['missing','one']).map(row=>row.id),['one']);
 assert.deepEqual(selectedAccountsForMessage(rows,rows.map(row=>row.id)).map(row=>row.id),['one','two','three']);
});
test('All selects the full original customer group, including zero and negative balances',()=>{
 const rows=[customer(),customer({id:'zero',balance:0}),customer({id:'credit',balance:-5})];
 assert.deepEqual(applyRecipientSelection(rows,'all',[]),['one','zero','credit']);
});
test('All to Eligible unchecks non-positive balances and leaves every row in scope',()=>{
 const rows=[customer(),customer({id:'zero',balance:0}),customer({id:'credit',balance:-5})];
 const all=applyRecipientSelection(rows,'all',[]);
 assert.deepEqual(applyRecipientSelection(rows,'eligible',all),['one']);
 assert.equal(rows.length,3);
});
test('Eligible to All selects every original customer again',()=>{
 const rows=[customer(),customer({id:'zero',balance:0})];
 const eligible=applyRecipientSelection(rows,'eligible',[]);
 assert.deepEqual(eligible,['one']);
 assert.deepEqual(applyRecipientSelection(rows,'all',eligible),['one','zero']);
});
test('Manual preserves All and Eligible selections without resetting them',()=>{
 const rows=[customer(),customer({id:'zero',balance:0}),customer({id:'other',balance:20})];
 const all=applyRecipientSelection(rows,'all',[]);
 assert.deepEqual(applyRecipientSelection(rows,'manual',all),all);
 const eligible=applyRecipientSelection(rows,'eligible',all);
 assert.deepEqual(applyRecipientSelection(rows,'manual',eligible),eligible);
});
test('Manual checkbox edits preserve selections outside the current search or page',()=>{
 const rows=[customer(),customer({id:'zero',balance:0}),customer({id:'other',balance:20})];
 const eligible=applyRecipientSelection(rows,'eligible',[]);
 const afterCheckingVisibleZero=toggleRecipientSelection(eligible,'zero',true);
 assert.deepEqual(afterCheckingVisibleZero,['one','other','zero']);
 const afterUncheckingVisibleOne=toggleRecipientSelection(afterCheckingVisibleZero,'one',false);
 assert.deepEqual(afterUncheckingVisibleOne,['other','zero']);
});
test('message selection continues excluding ineligible customers',()=>{
 assert.equal(canMessageCustomer(customer(),true),true);
 for(const row of [customer({opted_out:true}),customer({is_active:false}),customer({phone:'bad'}),customer({balance:0})])assert.equal(canMessageCustomer(row,true),false);
 assert.equal(canMessageCustomer(customer({balance:0}),false),true);
});
