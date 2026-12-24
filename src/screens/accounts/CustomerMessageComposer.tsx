'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import Button from '@/src/components/common/Button';
import {useTemplate} from '@/src/screens/messaging/TemplatePicker';
import {useCreateCampaign,useSendCampaign} from '@/src/queries/campaignQueries';
import {fillTemplate} from '@/lib/message-templates';
import AnnouncementRecipients from '@/src/screens/announcements/AnnouncementRecipients';
import type {Account} from '@/lib/customer-profiles';

export function canMessageCustomer(row:Account,reminder:boolean){
 return row.is_active&&!row.opted_out&&/^[1-9]\d{10,14}$/.test(row.phone)&&(!reminder||Number(row.balance)>0);
}
export default function CustomerMessageComposer({rows,ready,onCancel}:{rows:Account[];ready:boolean;onCancel?:()=>void}){
 const [selected,setSelected]=useState(()=>rows.map(row=>row.id));
 const [search,setSearch]=useState('');const [previewId,setPreviewId]=useState('');const [confirmOpen,setConfirmOpen]=useState(false);
 const [campaign,setCampaign]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [result,setResult]=useState('');
 const lock=useRef(false);const dialog=useRef<HTMLDialogElement>(null);
 const createCampaign=useCreateCampaign(),sendCampaign=useSendCampaign();
 const locked=busy||!!campaign||!!result;
 const {template,picker}=useTemplate(false,false,locked,true);
 const selectedIds=new Set(selected);
 const canSelect=(row:Account)=>canMessageCustomer(row,!!template?.unpaid);
 const recipients=rows.filter(row=>selectedIds.has(row.id)&&canSelect(row));
 const visible=rows.filter(row=>`${row.customer_code} ${row.name} ${row.phone}`.toLowerCase().includes(search.toLowerCase()));
 const message=(row:Account)=>template?fillTemplate(template,{...row,unpaid_amount:row.balance}).message:'';
 useEffect(()=>{const element=dialog.current;if(!element)return;if(confirmOpen&&!element.open)element.showModal();if(!confirmOpen&&element.open)element.close();},[confirmOpen]);
 async function queue(){
  if(lock.current||!template||!ready||!recipients.length||recipients.length>10000)return;
  lock.current=true;setBusy(true);setError('');
  try{
   let id=campaign;
   if(!id){const created=await createCampaign.mutateAsync({title:template.unpaid?'Outstanding balance reminders':'Customer service update',type:template.unpaid?'PAYMENT_REMINDER':'CUSTOM',message_id:template.id,target_filter:{...(template.unpaid?{source:'ACCOUNT_BALANCE'}:{}),ids:recipients.map(row=>row.id)}});id=created.id;setCampaign(id);}
   const queued=await sendCampaign.mutateAsync({id,confirmed:true,allow_resend:false});
   if(!queued.recipient_count){setCampaign('');setError(queued.message);return;}
   setResult(queued.message);setConfirmOpen(false);
  }catch(e){setError(e instanceof Error?e.message:'Unable to queue messages. Try again.');}
  finally{lock.current=false;setBusy(false);}
 }
 const status=<>
  {!ready&&template&&<p role="alert" className="whatsapp-notice mt-4">Check Fast2SMS configuration in Settings.</p>}
  {selected.length>recipients.length&&<p className="history-muted text-sm mt-3">{selected.length-recipients.length} selected customer(s) cannot receive this template and will be skipped.</p>}
  {error&&!confirmOpen&&<p role="alert" className="whatsapp-error mt-3">{error}</p>}
  {result&&<div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900 mt-4"><span>{result}</span><Link href={`/history/${campaign}`} className="history-button history-button-solid">View message history</Link></div>}
 </>;
 return <>
  <AnnouncementRecipients rows={rows} visible={visible} recipients={recipients} selectedIds={selectedIds} canSelect={canSelect} template={template} picker={picker} reminder={!!template?.unpaid} showImage error={''} search={search} setSearch={setSearch} setSelected={setSelected} selected={selected} previewId={previewId} setPreviewId={setPreviewId} message={message} onCancel={onCancel} onReview={()=>{setError('');setConfirmOpen(true)}} selectedGroup locked={locked} sendDisabled={busy||!ready} hideSend={!!result} status={status}/>
  <dialog ref={dialog} className="whatsapp-confirm" aria-labelledby="confirm-customer-message-title" onCancel={event=>{event.preventDefault();if(!busy)setConfirmOpen(false)}} onClose={()=>setConfirmOpen(false)}>
   <h2 id="confirm-customer-message-title">Confirm WhatsApp message</h2><p>Queue a message for <strong>{recipients.length} {recipients.length===1?'recipient':'recipients'}</strong>? Eligibility and outstanding balances will be checked again before messages are queued.</p>{error&&<p role="alert" className="whatsapp-error">{error}</p>}<div className="whatsapp-confirm-actions"><Button type="button" className="history-button" disabled={busy} onClick={()=>setConfirmOpen(false)}>Cancel</Button><Button type="button" className="history-button history-button-solid" disabled={busy||!ready||!template||!recipients.length} loading={busy} onClick={()=>void queue()}>{busy?'Queuing...':campaign?'Retry queue':`Confirm & queue ${recipients.length} ${recipients.length===1?'message':'messages'}`}</Button></div>
  </dialog>
 </>;
}
