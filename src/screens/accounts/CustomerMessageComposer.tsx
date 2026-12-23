'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Button from '@/src/components/common/Button';
import Dropdown from '@/src/components/common/Dropdown';
import Input from '@/src/components/common/Input';
import SearchBox from '@/src/components/common/SearchBox';
import PaymentHeader from '@/src/screens/settings/PaymentHeader';
import {useMessagingSettings} from '@/src/queries/messagingQueries';
import {useCreateCampaign,useSendCampaign} from '@/src/queries/campaignQueries';
import {fillTemplate} from '@/lib/message-templates';
import type {Account} from '@/lib/customer-profiles';

export function canMessageCustomer(row:Account,reminder:boolean){
 return row.is_active&&!row.opted_out&&/^[1-9]\d{10,14}$/.test(row.phone)&&(!reminder||Number(row.balance)>0);
}

export default function CustomerMessageComposer({rows,ready}:{rows:Account[];ready:boolean}){
 const {data,isLoading,error:templatesError}=useMessagingSettings();
 const choices=data?.templates.filter(item=>!item.receipt)??[];
 const [templateId,setTemplateId]=useState('');
 const template=templateId?choices.find(item=>item.id===templateId):choices[0];
 const [selected,setSelected]=useState(()=>rows.map(row=>row.id));
 const [search,setSearch]=useState('');
 const [previewOpen,setPreviewOpen]=useState(false);
 const [campaign,setCampaign]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [result,setResult]=useState('');
 const lock=useRef(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const createCampaign=useCreateCampaign(),sendCampaign=useSendCampaign();
 const selectedIds=new Set(selected);
 const available=rows.filter(row=>canMessageCustomer(row,!!template?.unpaid));
 const recipients=available.filter(row=>selectedIds.has(row.id));
 const allSelected=available.length>0&&recipients.length===available.length;
 const eligibleIds=new Set(recipients.map(row=>row.id));
 const visible=rows.filter(row=>`${row.customer_code} ${row.name} ${row.phone}`.toLowerCase().includes(search.toLowerCase()));
 const previewCustomer=recipients[0];
 const preview=template&&previewCustomer?fillTemplate(template,{...previewCustomer,unpaid_amount:previewCustomer.balance}).message:'';
 const locked=busy||!!campaign||!!result;

 useEffect(()=>{
  const element=dialog.current;
  if(!element)return;
  if(previewOpen&&!element.open)element.showModal();
  if(!previewOpen&&element.open)element.close();
 },[previewOpen]);

 async function queue(){
  if(lock.current||!template||!ready||!recipients.length||recipients.length>10000)return;
  lock.current=true;setBusy(true);setError('');
  try{
   let id=campaign;
   if(!id){
    const created=await createCampaign.mutateAsync({title:template.unpaid?'Outstanding balance reminders':'Customer service update',type:template.unpaid?'PAYMENT_REMINDER':'CUSTOM',message_id:template.id,target_filter:{...(template.unpaid?{source:'ACCOUNT_BALANCE'}:{}),ids:recipients.map(row=>row.id)}});
    id=created.id;setCampaign(id);
   }
   const queued=await sendCampaign.mutateAsync({id,confirmed:true,allow_resend:false});
   if(!queued.recipient_count){setCampaign('');setError(queued.message);return;}
   setResult(queued.message);
  }catch(e){setError(e instanceof Error?e.message:'Unable to queue messages. Try again.');}
  finally{lock.current=false;setBusy(false);}
 }

 return <div className="space-y-4">
  <div className="flex flex-wrap items-end justify-between gap-3">
   <div className="flex min-w-0 flex-wrap items-center gap-3">
    <h1 className="text-lg font-semibold text-sv-text">Selected customers</h1>
    <span className="text-sm text-sv-muted" aria-live="polite">{recipients.length} selected</span>
   </div>
   <div className="flex w-full flex-wrap items-end justify-end gap-2 sm:w-auto">
    <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-sv-muted sm:w-60 sm:flex-none">Template
     <Dropdown aria-label="WhatsApp template" className="sv-field h-9 text-sm" value={template?.id??''} disabled={locked||isLoading||!choices.length} onChange={event=>setTemplateId(event.target.value)}>
      {!template&&<option value="">Choose a template</option>}
      {choices.map(item=><option key={item.id} value={item.id}>{item.label} · {item.id}</option>)}
     </Dropdown>
    </label>
    <Button type="button" className="sv-button min-h-9 border-sv-border bg-white px-3 text-sv-text" disabled={!template||!previewCustomer} onClick={()=>setPreviewOpen(true)}>Preview</Button>
   </div>
  </div>
  {templatesError&&<p role="alert" className="text-sm text-red-700">{templatesError.message}</p>}
  {!isLoading&&!choices.length&&<p role="alert" className="text-sm text-red-700">No approved template is configured. Check Settings.</p>}
  {!ready&&choices.length>0&&<p role="alert" className="text-sm text-red-700">Check Fast2SMS configuration in Settings.</p>}
  {error&&<p role="alert" className="border-l-4 border-sv-red bg-red-50 px-3 py-2 text-red-900">{error}</p>}
  {result&&<div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900"><span>{result}</span><Link href={`/history/${campaign}`} className="sv-button bg-sv-primary text-white">View message history</Link></div>}
  <SearchBox className="sv-field max-w-sm" aria-label="Find recipient" placeholder="Find a name, customer ID or phone number" value={search} onChange={event=>setSearch(event.target.value)}/>
  {selected.length>recipients.length&&<p className="text-sm text-sv-muted">{selected.length-recipients.length} selected customer(s) cannot receive this template and will be skipped.</p>}
  {recipients.length>10000&&<p role="alert" className="text-sm text-red-700">Select up to 10,000 customers per message campaign.</p>}
  <div className="max-h-[65dvh] min-w-0 overflow-auto">
   <table className="w-full border-separate border-spacing-0">
    <thead className="sticky top-0 z-10 bg-sv-primary text-white [&_tr]:bg-sv-primary"><tr><th scope="col" className="sv-th"><label className="inline-flex items-center justify-center gap-2"><Input type="checkbox" className="size-4 accent-sv-primary" aria-label="Select all customers" checked={allSelected} disabled={locked||!available.length} ref={input=>{if(input)input.indeterminate=recipients.length>0&&!allSelected;}} onChange={event=>setSelected(event.target.checked?rows.map(row=>row.id):[])}/> Send</label></th><th scope="col" className="sv-th">Customer ID</th><th scope="col" className="sv-th">Customer</th><th scope="col" className="sv-th">Phone</th><th scope="col" className="sv-th">{template?.unpaid?'Amount due':'Area'}</th></tr></thead>
    <tbody className="[&>tr:nth-child(odd)]:bg-sv-row-alt [&>tr:nth-child(even)]:bg-sv-page">{visible.map(row=><tr key={row.id}>
     <td className="sv-td"><Input type="checkbox" className="size-3.5 accent-sv-primary" aria-label={`Send to ${row.name}`} checked={eligibleIds.has(row.id)} disabled={locked||!canMessageCustomer(row,!!template?.unpaid)} onChange={event=>{const checked=event.target.checked;setSelected(current=>checked?[...current,row.id]:current.filter(id=>id!==row.id));}}/></td>
     <td className="sv-td">{row.customer_code}</td><td className="sv-td">{row.name}</td><td className="sv-td">{row.phone}</td><td className="sv-td">{template?.unpaid?`₹${row.balance??0}`:row.area}</td>
    </tr>)}</tbody>
   </table>
   {!visible.length&&<p className="p-4 text-sm text-sv-muted">No customers match your search.</p>}
  </div>
  {!result&&<div className="flex justify-end"><Button type="button" className="sv-button min-h-10 bg-sv-primary px-5 text-white" disabled={busy||!ready||!template||!recipients.length||recipients.length>10000} loading={busy} onClick={()=>void queue()}>{busy?'Queuing…':campaign?'Retry queue':'Confirm & queue'}</Button></div>}
  <dialog ref={dialog} className="sv-dialog w-[min(92vw,480px)] border-sv-border p-0 shadow-xl" aria-labelledby="message-preview-title" onClose={()=>setPreviewOpen(false)} onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
   <div className="flex items-center justify-between border-b border-sv-border px-4 py-3"><h2 id="message-preview-title" className="font-semibold">Message preview</h2><Button type="button" className="grid size-8 place-items-center rounded border border-sv-border" aria-label="Close preview" onClick={()=>dialog.current?.close()}>×</Button></div>
   <div className="space-y-3 bg-[#eee9e1] p-4"><p className="text-xs text-sv-muted">Preview for {previewCustomer?.name}</p><div className="rounded-lg bg-white p-3 shadow-sm">{previewOpen&&template?.imageHeader&&<div className="mb-3"><PaymentHeader/></div>}<p className="whitespace-pre-wrap break-words text-sm">{preview}</p>{template?.paymentButton&&<p className="mt-3 border-t border-sv-border pt-3 text-center text-sm text-sv-blue">Open payment link</p>}</div></div>
  </dialog>
 </div>;
}
