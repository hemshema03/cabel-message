import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {blankForm,entry} from '../lib/customer-profiles';

test('import, monthly accrual, settlement and edits preserve the customer balance',async()=>{
  const db=new PGlite();
  try{
    await db.exec("create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select null::uuid$$;");
    for(const file of ['0001_initial','0004_customer_cin','0005_customer_accounts','0007_rename_collection_agent','0008_edit_priced_masters','0009_customer_discounts','0012_edit_profile_balance']){
      const sql=readFileSync('supabase/migrations/'+file+'.sql','utf8');
      await db.exec(sql.replace('create extension if not exists pgcrypto;','').split('create extension if not exists pg_cron;')[0]);
    }
    await db.exec(readFileSync('supabase/migrations/0019_allow_negative_customer_discount.sql','utf8'));
    await db.exec("insert into customer_master(kind,name,amount) values ('channel','Sports',25)");
    const input=entry({...blankForm(),customer_code:'A',name:'Sample',monthly_rent:'200',balance:'-10',channels:['Sports'],agent:'Collector',plan:'Basic'});
    const insert=()=>db.query('select save_customer_profiles($1::jsonb)',[JSON.stringify([input])]);
    await insert();await insert();
    await db.exec("update customers set next_charge=(date_trunc('month',now() at time zone 'Asia/Kolkata')-interval '1 month')::date");
    await db.exec('select accrue_customer_bills();select accrue_customer_bills()');
    const account=(await db.query<{id:string;balance:string}>('select id,balance from customers')).rows[0];
    assert.equal(Number(account.balance),440);
    await db.query('select settle_customer_balance($1,440)',[account.id]);
    await db.query('select save_customer_profiles($1::jsonb,$2)',[JSON.stringify([{...input,monthly_rent:300}]),account.id]);
    const paid=(await db.query<{balance:string;monthly_rent:string}>('select balance,monthly_rent from customers')).rows[0];
    assert.equal(Number(paid.balance),0);assert.equal(Number(paid.monthly_rent),300);
    assert.equal((await db.query('select * from customer_master')).rows.length,3);
    await db.query('select rename_collection_agent($1,$2)',['Collector','New Collector']);
    assert.equal((await db.query<{agent:string}>("select profile->>'agent' as agent from customers")).rows[0].agent,'New Collector');
    await db.query('select edit_priced_master($1,$2,$3,$4)',['channel','Sports','Sports Plus',40]);
    await db.query('select edit_priced_master($1,$2,$3,$4)',['plan','Basic','Standard',250]);
    const updated=(await db.query<{plan:string;channels:string[];channel_fee:string;monthly_rent:string}>("select profile->>'plan' as plan, profile->'channels' as channels,channel_fee,monthly_rent from customers")).rows[0];
    assert.equal(updated.plan,'Standard'); assert.deepEqual(updated.channels,['Sports Plus']);
    assert.equal(Number(updated.channel_fee),40); assert.equal(Number(updated.monthly_rent),300);
    await assert.rejects(db.query('select delete_priced_master($1,$2)',['channel','Sports Plus']),/assigned to customers/);
    await assert.rejects(db.query('select delete_priced_master($1,$2)',['plan','Standard']),/assigned to customers/);
    const discounted={...input,monthly_rent:300,discount:90,profile:{...input.profile,agent:'New Collector',plan:'Standard',channels:['Sports Plus']}};
    await db.query('select regenerate_customer_profile($1::jsonb,$2,$3,$4)',[JSON.stringify(discounted),account.id,0,0]);
    assert.equal(Number((await db.query<{balance:string}>('select balance from customers')).rows[0].balance),250);
    await db.exec("update customers set next_charge=date_trunc('month',now() at time zone 'Asia/Kolkata')::date; select accrue_customer_bills(); select accrue_customer_bills()");
    assert.equal(Number((await db.query<{balance:string}>('select balance from customers')).rows[0].balance),500);
    await assert.rejects(db.query('select regenerate_customer_profile($1::jsonb,$2,$3,$4)',[JSON.stringify(discounted),account.id,20,250]),/changed/);
    await db.query('select regenerate_customer_profile($1::jsonb,$2,$3,$4)',[JSON.stringify(discounted),account.id,20,500]);
    assert.equal(Number((await db.query<{balance:string}>('select balance from customers')).rows[0].balance),270);
    const edited={...discounted,name:'Updated',balance:700};
    await db.query('select save_customer_profile_with_balance($1::jsonb,$2,$3)',[JSON.stringify(edited),account.id,270]);
    const saved=(await db.query<{name:string;balance:string}>('select name,balance from customers')).rows[0];
    assert.equal(saved.name,'Updated');assert.equal(Number(saved.balance),700);
    await assert.rejects(db.query('select save_customer_profile_with_balance($1::jsonb,$2,$3)',[JSON.stringify({...edited,name:'Stale',balance:800}),account.id,270]),/changed/);
    const unchanged=(await db.query<{name:string;balance:string}>('select name,balance from customers')).rows[0];
    assert.equal(unchanged.name,'Updated');assert.equal(Number(unchanged.balance),700);
    await db.query('select regenerate_customer_profile($1::jsonb,$2,$3,$4)',[JSON.stringify({...edited,discount:-25}),account.id,0,700]);
    const negativeDiscount=(await db.query<{discount:string;balance:string}>('select discount,balance from customers')).rows[0];
    assert.equal(Number(negativeDiscount.discount),-25);assert.equal(Number(negativeDiscount.balance),365);
    assert.equal((await db.query("select name from customer_master where kind='agent' and name='New Collector'")).rows.length,1);
    await db.exec("insert into customer_master(kind,name) values ('agent','Other')");
    await assert.rejects(db.query('select rename_collection_agent($1,$2)',['New Collector','Other']));
    assert.equal((await db.query<{agent:string}>("select profile->>'agent' as agent from customers")).rows[0].agent,'New Collector');
    await db.query('select remove_customer_account($1)',[account.id]);
    await db.query('select delete_priced_master($1,$2)',['channel','Sports Plus']);
    await db.query('select delete_priced_master($1,$2)',['plan','Standard']);
    assert.equal((await db.query('select * from customers')).rows.length,0);
  }finally{await db.close();}
});
