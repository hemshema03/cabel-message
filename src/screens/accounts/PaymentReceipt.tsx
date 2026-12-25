'use client';
import Dropdown from '@/src/components/common/Dropdown';
import PaymentHeader from '@/src/screens/settings/PaymentHeader';
import Button from '@/src/components/common/Button';
import Input from '@/src/components/common/Input';
import {useState} from 'react';
import {receiptAmount} from '@/lib/payments';
import {fillTemplate} from '@/lib/message-templates';
import {useMessagingSettings} from '@/src/queries/messagingQueries';
import {useCreateReceipt,useSendCampaign} from '@/src/queries/campaignQueries';

export default function PaymentReceipt({customer,expanded=false}:{expanded?:boolean;customer:{id:string;name:string;phone:string;area:string}}){
 const {data}=useMessagingSettings();
 const createReceipt=useCreateReceipt(),sendCampaign=useSendCampaign();
 const [selected,setSelected]=useState('');
 const receipts=data?.templates.filter(item=>item.receipt)??[];
 const template=selected?receipts.find(item=>item.id===selected):receipts[0];
 const [amount,setAmount]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState('');
 const [error,setError]=useState('');
 const [campaign,setCampaign]=useState('');
 const valid=receiptAmount.safeParse(amount);
 const preview=template?fillTemplate(template,{...customer,paid_amount:amount.trim()}).message:'';
 const form=<div className="space-y-2 py-2">
  {result?<p role="status">{result}</p>:<>
   <p>{customer.name} · {customer.phone}</p>
   {receipts.length>1&&<label>Receipt template
    <Dropdown className="sv-field" value={template?.id??''} disabled={busy||!!campaign} onChange={event=>{setSelected(event.target.value);setConfirmed(false);}}>
     {receipts.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </Dropdown>
   </label>}
   {template?.imageHeader&&<PaymentHeader/>}
   <label>Amount received (₹)
    <Input className="sv-field" inputMode="decimal" value={amount} disabled={busy||!!campaign} onChange={event=>{setAmount(event.target.value);setConfirmed(false);}}/>
   </label>
   {amount&&!valid.success&&<p>Enter a positive amount with up to two decimal places.</p>}
   {valid.success&&template&&<p style={{whiteSpace:'pre-wrap'}}>{preview}</p>}
   <label><Input type="checkbox" disabled={busy||!valid.success} checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/> I verified this payment. This message leaves the bill unchanged.</label>
   {(!template||!data?.configured)&&<p>Enable an approved receipt template in Masters &rsaquo; WhatsApp templates by mapping the amount received.</p>}
   {error&&<p role="alert">{error}</p>}
   <Button className="sv-button bg-sv-primary text-white" disabled={busy||!template||!data?.configured||!valid.success||!confirmed} onClick={async()=>{
    if(!template||!valid.success||!confirmed||busy)return;
    const id=campaign||crypto.randomUUID();
    setCampaign(id);
    setBusy(true);setError('');
    try{
     await createReceipt.mutateAsync({id,customer_id:customer.id,message_id:template.id,paid_amount:valid.data,confirmed:true});
     const queued=await sendCampaign.mutateAsync({id,confirmed:true});
     setResult(queued.recipient_count?'Receipt queued. Check message history.':'No receipt queued. Check customer eligibility.');
    }catch{setError('Could not confirm the queue status. Check history before starting another receipt.');}
    finally{setBusy(false);}
   }}>{busy?'Queuing…':campaign?'Retry same receipt':'Confirm & queue receipt'}</Button>
  </>}
 </div>;
 return expanded?form:<details>
  <summary className="cursor-pointer py-2 font-semibold text-sv-primary">Send receipt</summary>
  {form}
 </details>;
}
