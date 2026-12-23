'use client';
import Button from '@/src/components/common/Button';
import Link from 'next/link';
import {useSyncExternalStore} from 'react';
import CustomerMessageComposer from '@/src/screens/accounts/CustomerMessageComposer';
import {useFetchCustomers} from '@/src/queries/customerQueries';
import {useMessagingSettings} from '@/src/queries/messagingQueries';
import {messageSelectionKey} from '@/lib/message-selection';

const subscribe=()=>()=>{};
function selectionSnapshot(){try{return sessionStorage.getItem(messageSelectionKey)??'[]';}catch{return '[]';}}
function parseSelection(raw:string|null):string[]|null{
 if(raw===null)return null;
 try{const value:unknown=JSON.parse(raw);return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):[];}
 catch{return [];}
}
export default function CustomerMessagePage(){
 const ids=parseSelection(useSyncExternalStore(subscribe,selectionSnapshot,()=>null));
 const customers=useFetchCustomers(!!ids?.length,0);
 const connection=useMessagingSettings();
 const selected=new Set(ids??[]);
 const rows=customers.data?.accounts.filter(row=>selected.has(row.id))??[];
 const missing=(ids?.length??0)-rows.length;
 const ready=!!connection.data?.configured&&connection.data.templates.length>0;
 return <main className="min-h-screen bg-[#f7f5f6] px-4 py-5 text-sv-text sm:px-6">
  <div className="space-y-4">
   <Link href="/accounts" aria-label="Back to all customers" title="Back to all customers" className="inline-grid size-10 place-items-center rounded border border-sv-border bg-white text-lg text-sv-text hover:bg-sv-row-alt">←</Link>
   {ids===null||customers.isLoading&&!!ids?.length?<p role="status" className="sv-panel">Loading selected customers…</p>:null}
   {ids?.length===0&&<section className="sv-panel"><p>No customers are selected. Select customers on the All customers page to start a message.</p><Link className="sv-button bg-sv-primary text-white" href="/accounts">Choose customers</Link></section>}
   {customers.error&&<section className="sv-panel" role="alert"><p>{customers.error.message}</p><Button className="sv-button border-sv-border bg-white" onClick={()=>customers.refetch()}>Try again</Button></section>}
   {missing>0&&customers.data&&<p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{missing} selected customer(s) could not be found and won’t be included.</p>}
   {!!rows.length&&<CustomerMessageComposer rows={rows} ready={ready}/>}
  </div>
 </main>;
}
