import {z} from 'zod';
import {phone} from './domain';

export const columns = [
  ['status','STATUS'], ['customer_code','CUSTOMER ID'], ['name','CUSTOMER NAME'],
  ['door','DOOR NO'], ['street','STREET'], ['area','AREA'], ['city','CITY'],
  ['mobile','MOBILE'], ['box','BOX TYPE'], ['vc','VC NUMBER'], ['mso','MSO NAME'],
  ['monthly_rent','MONTHLY RENT'], ['installation_amount','INSTALLATION AMOUNT'], ['balance','OUTSTANDING AMOUNT'],
  ['agent','COLLECTION AGENT'], ['plan','MAIN PACKAGE'],
] as const;
type Field=typeof columns[number][0];
export type Master={kind:'plan'|'channel'|'agent';name:string;amount:number};
export type Street={id:string;name:string;area:string;city:string};
export type Form=Record<Field|'discount'|'installation_date',string> & {channels:string[];street_id?:string};
export type Account={id:string;customer_code:string;name:string;phone:string;area:string;
  created_at?:string;
  is_active:boolean;opted_out:boolean;monthly_rent:number;channel_fee:number;balance:number;discount:number;
  profile:Partial<Record<Field|'installation_date',string>> & {channels?:string[];street_id?:string}};
export function blankForm():Form {
  return {status:'Active',customer_code:'',name:'',door:'',street:'',area:'',city:'',mobile:'',
    box:'',vc:'',mso:'',monthly_rent:'',installation_amount:'0',installation_date:'',balance:'',discount:'0',agent:'',plan:'',channels:[]};
}
export function accountForm(row:Account):Form {
  return {...blankForm(),...row.profile,channels:row.profile.channels??[],customer_code:row.customer_code,name:row.name,
    status:row.profile.status || (row.is_active?'Active':'Inactive'),mobile:row.profile.mobile??row.phone,area:row.area??'',
    installation_date:displayInstallationDate(row.profile.installation_date??''),monthly_rent:String(row.monthly_rent),balance:String(row.balance),discount:String(row.discount??0)};
}
export function displayInstallationDate(value:string){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 return match?`${match[3]}/${match[2]}/${match[1]}`:value;
}
export function formatInstallationDateInput(value:string){
 const digits=value.replace(/\D/g,'').slice(0,8);
 return digits.length<=2?digits:digits.length<=4?`${digits.slice(0,2)}/${digits.slice(2)}`:`${digits.slice(0,2)}/${digits.slice(2,4)}/${digits.slice(4)}`;
}
const installationDate=z.preprocess(value=>{
 if(typeof value!=='string')return value;
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
 return match?`${match[3]}-${match[2]}-${match[1]}`:value;
},z.union([z.string().date(),z.literal('')])).default('');
const amount=z.coerce.number().finite().min(-9999999999).max(9999999999).multipleOf(0.01);
const text=z.string().trim().max(1000);
export const formSchema=z.object({
  status:text.min(1),customer_code:text.min(1),name:text.min(1),door:text,street:text,area:text,city:text,mobile:text,discount:amount.nonnegative().default(0),
  box:text,vc:text,mso:text,monthly_rent:amount.nonnegative(),installation_amount:z.preprocess(value=>value===''||value==null?0:value,amount.nonnegative()).transform(String),installation_date:installationDate,balance:amount,agent:text,plan:text,
  channels:z.array(text.min(1)).max(200),street_id:z.string().uuid().optional()
});
export const newCustomerFormSchema=formSchema.extend({
 status:z.enum(['Active','Inactive']).default('Active'),box:z.enum(['','HD','SD']).default(''),
 customer_code:text.min(1),name:text.min(1),door:text.min(1),street:text.min(1),area:text.min(1),city:text.min(1),
 mobile:text.min(1).refine(value=>{try{phone(value);return true;}catch{return false;}},'Enter a valid mobile number.'),
 agent:text.min(1),vc:text.min(1),plan:text.min(1),street_id:z.string().uuid(),
 monthly_rent:z.preprocess(value=>typeof value==='string'&&!value.trim()?undefined:value,amount.nonnegative()),
});
export function selectMainPackage(form:Form,plan:Master|undefined,editing:boolean):Form{
 return {...form,plan:plan?.name??'',monthly_rent:plan?String(plan.amount):'',...(!editing?{balance:plan?String(plan.amount):''}:{})};
}
export function entry(input:unknown){
  const {customer_code,name,area,monthly_rent,balance,discount,...profile}=formSchema.parse(input);
  let number='';
  try{number=phone(profile.mobile)}catch{/* Keep the original mobile in the profile for correction. */}
  // Older database functions still expect this field until the removal migration is applied.
  return {customer_code,name,area,cin:'',monthly_rent,balance,discount,phone:number,is_active:profile.status.toLowerCase()==='active',profile};
}

