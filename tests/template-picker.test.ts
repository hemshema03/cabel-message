import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import ImportRecipients from '../components/import-recipients';
import {paymentReceipt} from '../lib/message-templates';

function screen(count:number,unpaid=false){
 const client=new QueryClient();
 client.setQueryData(['fast2sms-settings'],{
  configured:true,missing:[],locked:['Tamil reminder'],
  templates:[{id:'51981',receipt:true,unpaid:false,body:paymentReceipt,label:'English payment receipt'}],
 });
 const rows=Array.from({length:count},(_,i)=>({id:String(i),name:'Customer '+i,phone:'919876543210',area:'',is_active:true,opted_out:false,unpaid_amount:250}));
 return renderToStaticMarkup(createElement(QueryClientProvider,{client},createElement(ImportRecipients,{rows,unpaid,ready:true})));
}

test('receipt-only configuration opens the receipt form for one customer',()=>{
 const html=screen(1);
 assert.match(html,/English payment receipt · 51981/);
 assert.match(html,/Amount received/);
 assert.match(html,/Confirm &amp; queue receipt/);
 assert.doesNotMatch(html,/service template|Review 1 recipients/);
});

test('receipts require one explicit customer in a group and stay out of unpaid reminders',()=>{
 const group=screen(2);
 assert.match(group,/type="radio"/);
 assert.doesNotMatch(group,/Select all eligible|Confirm &amp; queue receipt|Review 2 recipients/);
 const unpaid=screen(1,true);
 assert.match(unpaid,/Not approved yet/);
 assert.doesNotMatch(unpaid,/51981|Amount received/);
});
