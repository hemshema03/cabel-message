import {test} from 'node:test';
import assert from 'node:assert/strict';
import {customerAccountsRequest} from '../src/queries/customerQueries';
import {previewUnpaidFile} from '../src/queries/campaignQueries';

test('customer directory requests preserve JSON and multipart contracts',async()=>{
 const original=globalThis.fetch;
 const calls:{url:string;init?:RequestInit}[]=[];
 globalThis.fetch=async(input,init)=>{calls.push({url:String(input),init});return Response.json({message:'Saved'});};
 try{
  await customerAccountsRequest();
  await customerAccountsRequest({action:'master',name:'Example'});
  const form=new FormData();form.set('file',new File(['data'],'customers.xlsx'));
  await customerAccountsRequest(form);
  assert.equal(calls[0].url,'/api/customer-accounts');assert.equal(calls[0].init,undefined);
  assert.equal(calls[1].init?.body,JSON.stringify({action:'master',name:'Example'}));
  assert.equal((calls[1].init?.headers as Record<string,string>)['Content-Type'],'application/json');
  assert.equal(calls[2].init?.body,form);assert.equal(calls[2].init?.headers,undefined);
 }finally{globalThis.fetch=original;}
});

test('unpaid preview sends the selected file as multipart form data',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=async(input,init)=>{
  assert.equal(String(input),'/api/imports/preview');assert.equal(init?.method,'POST');
  assert.ok(init?.body instanceof FormData);assert.equal(init.body.get('kind'),'UNPAID');
  assert.equal((init.body.get('file') as File).name,'unpaid.xlsx');
  return Response.json({rows:[]});
 };
 try{assert.deepEqual(await previewUnpaidFile(new File(['data'],'unpaid.xlsx')),{rows:[]});}
 finally{globalThis.fetch=original;}
});
