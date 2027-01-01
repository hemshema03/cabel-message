import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accountForm,blankForm,entry,formatInstallationDateInput,newCustomerFormSchema,selectMainPackage,type Form} from '@/lib/customer-profiles';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {printOrientation,Profile} from '@/src/screens/accounts/CustomerAccounts';

const complete=():Form=>({...blankForm(),customer_code:'A1',name:'Ravi',door:'12',street:'Main Street',street_id:'00000000-0000-4000-8000-000000000001',area:'North',city:'Coimbatore',mobile:'9876543210',agent:'Collector',vc:'VC1',plan:'Basic',monthly_rent:'250',balance:'250'});

test('customer print orientation adapts to the number of visible columns',()=>{
 assert.equal(printOrientation(7),'portrait');
 assert.equal(printOrientation(8),'landscape');
});

test('new customer form requires every marked field and accepts empty optional fields',()=>{
 const form=complete();
 assert.equal(newCustomerFormSchema.safeParse({...form,box:'',mso:'',balance:'',installation_amount:'',installation_date:'',discount:''}).success,true);
 assert.equal(newCustomerFormSchema.safeParse({...form,discount:'-50'}).success,true);
 for(const field of ['customer_code','name','door','street','area','city','mobile','agent','vc','plan','monthly_rent','street_id'] as const)
  assert.equal(newCustomerFormSchema.safeParse({...form,[field]:''}).success,false,`${field} must be required`);
 assert.equal(newCustomerFormSchema.safeParse({...form,mobile:'invalid'}).success,false);
 assert.equal(newCustomerFormSchema.safeParse({...form,box:'Other'}).success,false);
 assert.equal(newCustomerFormSchema.safeParse({...form,status:'Unknown'}).success,false);
});

test('selecting a plan fills new customer amounts while preserving existing balances',()=>{
 const basic={kind:'plan' as const,name:'Basic',amount:250};
 const premium={kind:'plan' as const,name:'Premium',amount:400};
 const selected=selectMainPackage(blankForm(),basic,false);
 assert.equal(selected.monthly_rent,'250');assert.equal(selected.balance,'250');
 const changed=selectMainPackage(selected,premium,false);
 assert.equal(changed.monthly_rent,'400');assert.equal(changed.balance,'400');
 const editing=selectMainPackage({...selected,balance:'750'},premium,true);
 assert.equal(editing.monthly_rent,'400');assert.equal(editing.balance,'750');
});

test('installation date is optional, validated and saved with the customer profile',()=>{
 const form={...complete(),installation_date:'24/12/2026'};
 assert.equal(entry(form).profile.installation_date,'2026-12-24');
 assert.equal(formatInstallationDateInput('24122026'),'24/12/2026');
 assert.equal(newCustomerFormSchema.safeParse({...form,installation_date:'30/02/2026'}).success,false);
 assert.equal(entry({...form,installation_date:''}).profile.installation_date,'');
 assert.equal(accountForm({id:'a',customer_code:'A',name:'Ravi',phone:'919876543210',area:'North',is_active:true,opted_out:false,monthly_rent:250,channel_fee:0,balance:250,discount:0,profile:{installation_date:'2026-12-24'}}).installation_date,'24/12/2026');
});

test('add customer form presents the requested order and disables incomplete saves',()=>{
 const html=renderToStaticMarkup(createElement(Profile,{form:blankForm(),setForm:()=>{},masters:[],streets:[],editing:false,busy:false,onSave:()=>{},onClose:()=>{}}));
 const discountIndex=html.indexOf('Monthly discount (INR)');
 const discountInput=html.slice(discountIndex,html.indexOf('>',discountIndex)+1);
 assert.match(discountInput,/type="number"/);assert.doesNotMatch(discountInput,/\bmin=/);
 const labels=['CUSTOMER NAME','CUSTOMER ID','STATUS','DOOR NO','Street','AREA','CITY','MOBILE','COLLECTION AGENT','BOX TYPE','VC NUMBER','MSO NAME','MAIN PACKAGE','BASE PLAN AMOUNT','OUTSTANDING AMOUNT','INSTALLATION AMOUNT','INSTALLATION DATE','Monthly discount'];
 let previous=-1;for(const label of labels){const index=html.indexOf(label,previous+1);assert.ok(index>previous,`${label} should follow previous field`);previous=index;}
 assert.match(html,/Select HD or SD/);assert.match(html,/DD\/MM\/YYYY/);
 assert.doesNotMatch(html,/Monthly rent/);
 assert.match(html,/<button[^>]*disabled=""[^>]*>Save customer<\/button>/);
 const editHtml=renderToStaticMarkup(createElement(Profile,{form:{...blankForm(),monthly_rent:'250',discount:'-50'},setForm:()=>{},masters:[],streets:[],editing:true,busy:false,onSave:()=>{},onClose:()=>{}}));
 assert.match(editHtml,/surcharge/);
});
