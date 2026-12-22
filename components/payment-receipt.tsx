'use client';
import {useState} from 'react';
import {receiptAmount} from '@/lib/payments';
import {fillTemplate,paymentReceipt} from '@/lib/message-templates';
import {useMessagingSettings} from './template-picker';

async function post(path:string,body:unknown){
 const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw new Error('Could not confirm the queue status. Check history before starting another receipt.');
 return response.json();
}

export default function PaymentReceipt({customer,expanded=false}:{expanded?:boolean;customer:{id:string;name:string;phone:string;area:string}}){
 const {data}=useMessagingSettings();
 const template=data?.templates.find(item=>item.receipt);
 const [amount,setAmount]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState('');
 const [error,setError]=useState('');
 const [campaign,setCampaign]=useState('');
 const valid=receiptAmount.safeParse(amount);
 const preview=template?fillTemplate(template,{...customer,paid_amount:amount.trim()}).message:paymentReceipt.replace('{{paid_amount}}',()=>amount.trim());
 const form=<div className="space-y-2 py-2">
  {result?<p role="status">{result}</p>:<>
   <p>{customer.name} · {customer.phone}</p>
   <label>Amount received (₹)
    <input className="sv-field" inputMode="decimal" value={amount} disabled={busy||!!campaign} onChange={event=>{setAmount(event.target.value);setConfirmed(false);}}/>
   </label>
   {amount&&!valid.success&&<p>Enter a positive amount with up to two decimal places.</p>}
   {valid.success&&<p style={{whiteSpace:'pre-wrap'}}>{preview}</p>}
   <label><input type="checkbox" disabled={busy||!valid.success} checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/> I verified this payment. This message leaves the bill unchanged.</label>
   {(!template||!data?.configured)&&<p>Configure Fast2SMS and the receipt Message ID in Settings.</p>}
   {error&&<p role="alert">{error}</p>}
   <button className="sv-button bg-sv-primary text-white" disabled={busy||!template||!data?.configured||!valid.success||!confirmed} onClick={async()=>{
    if(!template||!valid.success||!confirmed||busy)return;
    const id=campaign||crypto.randomUUID();
    setCampaign(id);
    setBusy(true);setError('');
    try{
     await post('receipts',{id,customer_id:customer.id,message_id:template.id,paid_amount:valid.data,confirmed:true});
     const queued=await post('campaigns/'+id+'/send',{confirmed:true});
     setResult(queued.recipient_count?'Receipt queued. Check message history.':'No receipt queued. Check customer eligibility.');
    }catch{setError('Could not confirm the queue status. Check history before starting another receipt.');}
    finally{setBusy(false);}
   }}>{busy?'Queuing…':campaign?'Retry same receipt':'Confirm & queue receipt'}</button>
  </>}
 </div>;
 return expanded?form:<details>
  <summary className="cursor-pointer py-2 font-semibold text-sv-primary">Send receipt</summary>
  {form}
 </details>;
}
