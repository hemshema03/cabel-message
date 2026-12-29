'use client';
import Dropdown from '@/src/components/common/Dropdown';
import SearchableTemplateSelect from './SearchableTemplateSelect';
import PaymentHeader from '@/src/screens/settings/PaymentHeader';
import {useState} from 'react';
import {useMessagingSettings} from '@/src/queries/messagingQueries';

export function useTemplate(unpaid:boolean,showImage=true,disabled=false,searchable=false){
 const {data,isLoading,error}=useMessagingSettings();
 const [selected,setSelected]=useState('');
 const choices=data?.templates.filter(item=>(unpaid ? item.unpaid : true) && !item.receipt)??[];
 const template=selected?choices.find(t=>t.id===selected):choices.find(item=>!item.receipt)??choices[0];
 const picker=error?<p role="alert">{error.message}</p>:isLoading?<p>Loading templates…</p>:<div className="sv-label">
  {searchable&&choices.length>0&&<SearchableTemplateSelect choices={choices} value={template?.id??''} onChange={setSelected} disabled={disabled}/> }
  {!searchable&&choices.length>0&&<label className="grid gap-2 text-sm font-semibold text-[#444b55]">WhatsApp template
   <span className="relative block"><Dropdown aria-label="WhatsApp template" className="sv-field h-12 appearance-none rounded-xl border-[#ded5dc] bg-white pr-11 font-medium shadow-sm focus:border-sv-primary focus:outline-none focus:ring-2 focus:ring-[#f5d9e5]" value={template?.id??''} onChange={event=>setSelected(event.target.value)}>
    {!template&&<option value="">Choose a template</option>}
    {choices.map(item=><option key={item.id} value={item.id}>{item.label} · {item.id}</option>)}
   </Dropdown><span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-lg text-sv-primary">⌄</span></span>
  </label>}
  {showImage&&template?.imageHeader&&<PaymentHeader/>}
  {showImage&&template?.paymentButton&&<p>WhatsApp button &middot; Open payment link</p>}
  {!choices.length&&<p className="border-l-4 border-sv-yellow bg-amber-50 px-3 py-2 text-amber-950">{unpaid?'No payment reminder is configured.':'No approved template is configured.'} Check Masters &rsaquo; WhatsApp templates and payment settings.</p>}
 </div>;
 return {template,picker};
}
