'use client';
import Link from 'next/link';
import {useSyncExternalStore} from 'react';
import {useQuery} from '@tanstack/react-query';
import ImportRecipients from './import-recipients';
import {customerAccountsRequest} from './customer-accounts';
import {useMessagingSettings} from './template-picker';
import {messageSelectionKey} from '@/lib/message-selection';
import type {Account} from '@/lib/customer-profiles';

const subscribe=()=>()=>{};
function selectionSnapshot(){try{return sessionStorage.getItem(messageSelectionKey)??'[]';}catch{return '[]';}}
function parseSelection(raw:string|null):string[]|null{
 if(raw===null)return null;
 try{const value:unknown=JSON.parse(raw);return Array.isArray(value)?value.filter((id):id is string=>typeof id==='string'):[];}
 catch{return [];}
}
export default function CustomerMessagePage(){
 const ids=parseSelection(useSyncExternalStore(subscribe,selectionSnapshot,()=>null));
 const customers=useQuery<{accounts:Account[]}>({queryKey:['customer-accounts'],queryFn:()=>customerAccountsRequest(),enabled:!!ids?.length,staleTime:0,retry:false});
 const connection=useMessagingSettings();
 const selected=new Set(ids??[]);
 const rows=customers.data?.accounts.filter(row=>selected.has(row.id))??[];
 const missing=(ids?.length??0)-rows.length;
 const ready=!!connection.data?.configured&&connection.data.templates.length>0;
 return <main className="min-h-screen bg-[#f7f5f6] px-4 py-6 text-sv-text sm:px-6 sm:py-10">
  <div className="mx-auto max-w-6xl space-y-5">
   <Link href="/accounts" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-sv-primary hover:underline">← Back to all customers</Link>
   <header className="rounded-2xl border border-[#ecdee4] bg-white px-5 py-6 shadow-[0_8px_30px_rgba(64,33,47,0.04)] sm:px-7">
    <p className="text-xs font-bold uppercase tracking-[0.16em] text-sv-primary">Customer messaging</p>
    <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#292f3a]">Send a WhatsApp message</h1>
    <p className="mt-2 max-w-2xl text-sm leading-6 text-sv-muted">Choose a template, check the selected customers and review each message before sending.</p>
   </header>
   {ids===null||customers.isLoading&&!!ids?.length?<p role="status" className="sv-panel">Loading selected customers…</p>:null}
   {ids?.length===0&&<section className="sv-panel"><p>No customers are selected. Select customers on the All customers page to start a message.</p><Link className="sv-button bg-sv-primary text-white" href="/accounts">Choose customers</Link></section>}
   {customers.error&&<section className="sv-panel" role="alert"><p>{customers.error.message}</p><button className="sv-button border-sv-border bg-white" onClick={()=>customers.refetch()}>Try again</button></section>}
   {missing>0&&customers.data&&<p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{missing} selected customer(s) could not be found and won’t be included.</p>}
   {!!rows.length&&<ImportRecipients rows={rows} directory unpaid={false} ready={ready} showImage={false}/>}
  </div>
 </main>;
}
