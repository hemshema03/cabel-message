export const paymentReceipt=`Dear user,
Your last payment completed successfully

amount: {{paid_amount}}

Thank you.`;

export type Template = {
 receipt?:boolean;
 imageHeader?:boolean;
 paymentButton?:boolean;
 id:string;
 label:string;
 body:string;
 unpaid:boolean;
 gpay:string;
 link:string;
};
export type Contact = {name:string;area:string;customer_code?:string|null;cin?:string|null;phone?:string|null;unpaid_amount?:number|null;paid_amount?:string};
export function fillTemplate(template:Template,row:Contact){
 const values:Record<string,string>={
  name:row.name,area:row.area,amount:String(row.unpaid_amount??''),
  customer_code:row.customer_code??'',cin:row.cin??'',phone:row.phone??'',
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
