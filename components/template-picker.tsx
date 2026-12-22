'use client';
import PaymentHeader from './payment-header';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import type {Template} from '@/lib/message-templates';

export function useMessagingSettings(){
 return useQuery({
  queryKey:['fast2sms-settings'],
  queryFn:async():Promise<{configured:boolean;missing:string[];locked:string[];templates:Template[]}>=>{
   const response=await fetch('/api/fast2sms/status');
   if(!response.ok)throw new Error('Unable to load Fast2SMS settings.');
   return response.json();
  },
  retry:1,staleTime:25000,refetchInterval:30000,
 });
}

export function LockedTemplates({labels}:{labels?:string[]}){
 if(!labels?.length)return null;
 return <div className="border-l-4 border-sv-yellow bg-amber-50 px-3 py-2 text-amber-950" role="status">
  {labels.map(label=><p key={label}><strong>{label}</strong> · Locked — Not approved yet</p>)}
  <p>Waiting for Fast2SMS review.</p>
 </div>;
}

export function useTemplate(unpaid:boolean){
 const {data,isLoading,error}=useMessagingSettings();
 const [selected,setSelected]=useState('');
 const choices=data?.templates.filter(item=>item.unpaid===unpaid)??[];
 const template=selected?choices.find(t=>t.id===selected):choices.find(item=>!item.receipt)??choices[0];
 const picker=error?<p role="alert">{error.message}</p>:isLoading?<p>Loading templates…</p>:<div className="sv-label">
  {choices.length>0&&<label>Approved WhatsApp template
   <select className="sv-field" value={template?.id??''} onChange={event=>setSelected(event.target.value)}>
    {!template&&<option value="">Choose a template</option>}
    {choices.map(item=><option key={item.id} value={item.id}>{item.label} · {item.id}</option>)}
   </select>
  </label>}
  {template?.imageHeader&&<><PaymentHeader/><p>WhatsApp button · Open payment link (PayPakka)</p></>}
  {unpaid&&<LockedTemplates labels={data?.locked}/>}
  {!choices.length&&!(unpaid&&data?.locked.length)&&<p className="border-l-4 border-sv-yellow bg-amber-50 px-3 py-2 text-amber-950">{unpaid?'No payment reminder is configured.':'No receipt or service template is configured.'} Check Settings for details.</p>}
 </div>;
 return {template,picker};
}
