type ReportRow = {type?:unknown; fast2sms_request_id?:unknown; recipient_id?:unknown; mobile?:unknown; status?:unknown};
const phone = (value:unknown) => String(value??'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');

export function reportStatus(data:unknown, requestId:string, recipient:string):'PENDING'|'SENT'|'DELIVERED'|'READ'|'FAILED'|null {
 if(!data || typeof data!=='object')return null;
 const response=data as {success?:unknown;data?:unknown};
 if(response.success!==true||!Array.isArray(response.data))return null;
 const target=phone(recipient);
 if(!/^[6-9]\d{9}$/.test(target))return null;
 const row=(response.data as ReportRow[]).find(item=>item && (!item.type||item.type==='status_update') && (!item.fast2sms_request_id||item.fast2sms_request_id===requestId) && phone(item.recipient_id??item.mobile)===target);
 switch(typeof row?.status==='string'?row.status.toLowerCase():''){
  case 'pending':return 'PENDING';
  case 'accepted':case 'sent':return 'SENT';
  case 'delivered':return 'DELIVERED';
  case 'read':return 'READ';
  case 'failed':return 'FAILED';
  default:return null;
 }
}

export function canApplyReport(current:string, next:string){
 if(current==='READ')return false;
 if(current==='DELIVERED')return next==='READ';
 if(current==='PENDING')return ['SENT','DELIVERED','READ','FAILED'].includes(next);
 if(current==='SENT'||current==='ACCEPTED')return ['PENDING','DELIVERED','READ','FAILED'].includes(next);
 if(current==='FAILED')return ['DELIVERED','READ'].includes(next);
 return false;
}
