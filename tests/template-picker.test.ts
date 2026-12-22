import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import ImportRecipients from '../components/import-recipients';
import {paymentRequest} from '../lib/message-templates';

test('customer messaging offers the approved reminder and multiple eligible customers',()=>{
 const client=new QueryClient();
 client.setQueryData(['fast2sms-settings'],{configured:true,missing:[],templates:[{id:'51984',unpaid:true,imageHeader:true,body:paymentRequest,label:'Tamil payment request',gpay:'9876543210',link:''}]});
 const rows=[250,100,0].map((balance,i)=>({id:String(i),name:'Customer '+i,phone:'919876543210',area:'Example area',cin:'hidden-cin',is_active:true,opted_out:false,balance}));
 const html=renderToStaticMarkup(createElement(QueryClientProvider,{client},createElement(ImportRecipients,{rows,unpaid:false,ready:true,directory:true,showImage:false})));
 assert.match(html,/Tamil payment request/);
 assert.match(html,/Review 2 recipients/);
 assert.match(html,/250/);
 assert.match(html,/<td class="sv-td">₹250<\/td>/);
 assert.doesNotMatch(html,/<th[^>]*>CIN<\/th>|hidden-cin/);
 assert.doesNotMatch(html,/Not approved yet|Waiting for Fast2SMS review/);
 assert.doesNotMatch(html,/English payment receipt/);
 assert.doesNotMatch(html,/WhatsApp payment request header|Loading payment request image/);
});
