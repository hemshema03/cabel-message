export const stoppedCampaign=(status:string)=>['CANCELLED','DELETED'].includes(status);
export const canStopCampaign=(status:string)=>['DRAFT','QUEUED','RUNNING'].includes(status);
export const canSendCampaign=(status:string)=>['QUEUED','RUNNING'].includes(status);
export type DeliveryResult={id:string;status:string;recipient_phone:string;rendered_message:string;last_error:string|null;sent_at:string|null;provider_message_id?:string|null;delivered_at?:string|null;read_at?:string|null;created_at:string;customers:{cin?:string;name:string;customer_code:string;area:string}|null};
const customerOrder=new Intl.Collator('en-IN',{numeric:true,sensitivity:'base'});
export function orderDeliveries(rows:DeliveryResult[]){
 return [...rows].sort((a,b)=>{
  const first=a.customers?.customer_code?.trim()||'';
  const second=b.customers?.customer_code?.trim()||'';
  if(!first||!second)return first?-1:second?1:a.id.localeCompare(b.id);
  return customerOrder.compare(first,second)||a.id.localeCompare(b.id);
 });
}
export function notSentDeliveries(rows:DeliveryResult[]){
 return orderDeliveries(rows.filter(row=>!['SENT','DELIVERED','READ','ACCEPTED'].includes(row.status)));
}
export function filterDeliveries(rows:DeliveryResult[],search:string,status:string,area:string){
 const term=search.trim().toLowerCase();
 return rows.filter(row=>(!status||row.status===status)&&(!area||row.customers?.area===area)&&`${row.customers?.name??''} ${row.customers?.customer_code??''} ${row.customers?.cin??''} ${row.recipient_phone} ${row.rendered_message}`.toLowerCase().includes(term));
}
