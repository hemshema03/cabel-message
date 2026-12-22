'use client';
import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {PaymentSettings} from '@/lib/payment-settings';

async function request(settings?:PaymentSettings):Promise<PaymentSettings>{
 const response=await fetch('/api/settings/payment',settings?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)}:{cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Unable to load payment settings.');
 return result;
}

export default function PaymentSettingsForm(){
 const client=useQueryClient();
 const [draft,setDraft]=useState<PaymentSettings>();
 const settings=useQuery({queryKey:['payment-settings'],queryFn:()=>request(),retry:false});
 const save=useMutation({mutationFn:(value:PaymentSettings)=>request(value),onSuccess:async value=>{
  client.setQueryData(['payment-settings'],value);
  setDraft(undefined);
  await client.invalidateQueries({queryKey:['fast2sms-settings']});
 }});
 const values=draft??settings.data;
 return <section id="payment-settings" className="overflow-hidden rounded-2xl border border-[#eadfe3] bg-white shadow-[0_8px_30px_rgba(64,33,47,0.04)]">
  <div className="border-b border-[#f2eaed] px-5 py-5 sm:px-7"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#faedf2] text-lg font-bold text-sv-primary" aria-hidden="true">₹</span><div><h2 className="text-base font-bold text-[#292f3a]">Payment details</h2><p className="mt-1 text-sm leading-6 text-sv-muted">Add the details customers will use to pay their cable bill.</p></div></div></div>
  <div className="space-y-4 px-5 py-5 sm:px-7 sm:py-6">
  {settings.isLoading&&<p>Loading payment details…</p>}
  {settings.error&&<p role="alert">{settings.error.message} <button type="button" onClick={()=>settings.refetch()}>Try again</button></p>}
  {values&&<form className="space-y-5" onSubmit={event=>{event.preventDefault();save.mutate(values);}}>
   <div className="grid gap-5 lg:grid-cols-2">
   <label className="grid gap-2 text-sm font-semibold text-[#444b55]">GPay mobile number<input className="sv-field h-11 rounded-lg border-[#ded9dc] focus:border-sv-primary focus:outline-none focus:ring-2 focus:ring-[#f5d9e5]" type="tel" required value={values.gpay} disabled={save.isPending} onChange={event=>{setDraft({...values,gpay:event.target.value});save.reset();}}/><span className="text-xs font-normal leading-5 text-sv-muted">Shown in your payment reminder message.</span></label>
   <label className="grid gap-2 text-sm font-semibold text-[#444b55]">Payment link<input className="sv-field h-11 rounded-lg border-[#ded9dc] focus:border-sv-primary focus:outline-none focus:ring-2 focus:ring-[#f5d9e5]" type="url" required value={values.link} disabled={save.isPending} onChange={event=>{setDraft({...values,link:event.target.value});save.reset();}}/><span className="text-xs font-normal leading-5 text-sv-muted">Used by the payment button. Must begin with https://</span></label>
   </div>
   <div className="flex flex-wrap items-center gap-3 border-t border-[#f2eaed] pt-4"><button className="sv-button min-h-10 rounded-lg bg-sv-primary px-5 text-white" disabled={!draft||save.isPending}>{save.isPending?'Saving…':'Save payment details'}</button><span className="text-xs leading-5 text-sv-muted">Changes apply to new reminders.</span></div>
  </form>}
  {save.error&&<p role="alert">{save.error.message}</p>}
  {save.isSuccess&&<p role="status">Payment details saved.</p>}
  </div>
 </section>;
}
