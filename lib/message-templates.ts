export const defaultPaymentReminder=`வணக்கம் *{{name}}* அவர்களே,

தங்களின் கேபிள் டிவி சந்தா தொகை *₹{{amount}}* நிலுவையில் உள்ளது. தயவுசெய்து விரைவில் பணத்தைச் செலுத்துமாறு கேட்டுக்கொள்கிறோம்.

*GPay எண்:* *{{gpay}}*

*Payment Link:*
{{link}}

நன்றி!

*RajVision Mohan – Cable TV*`;

export const paymentRequest=`அன்பார்ந்த {{name}}, உங்கள் கேபிள் டிவி நிலுவைக் கட்டணம் ₹{{amount}} ஆகும். தயவுசெய்து கட்டணத்தைச் செலுத்தவும்.

GPay: {{gpay}}

பணம் செலுத்தியிருந்தால், இந்தச் செய்தியைப் புறக்கணிக்கவும். நன்றி! 🙏`;

export const plainPaymentReminder=defaultPaymentReminder.replaceAll('*','');
export const paymentReceipt=`Dear user,
Your last payment completed successfully

amount: {{paid_amount}}

Thank you.`;

export type Template = {
 receipt?:boolean;
 imageHeader?:boolean;
 id:string;
 label:string;
 body:string;
 unpaid:boolean;
 gpay:string;
 link:string;
};
export type Contact = {name:string;area:string;unpaid_amount?:number|null;paid_amount?:string};
export function fillTemplate(template:Template,row:Contact){
 const values:Record<string,string>={
  name:row.name,area:row.area,amount:String(row.unpaid_amount??''),
  paid_amount:row.paid_amount??"",gpay:template.gpay,link:template.link,
 };
 const parameters:string[]=[];
 const message=template.body.replace(/{{(\w+)}}/g,(_,key)=>{
  const value=values[key]??'';
  parameters.push(value);
  return value;
 });
 return {message,parameters};
}
