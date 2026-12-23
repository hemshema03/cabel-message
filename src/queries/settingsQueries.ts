import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import type {PaymentSettings} from '@/lib/payment-settings';
import type {MasterTemplate} from '@/lib/template-master';
import {apiRoutes} from '@/src/routes/apiRoutes';
import apiClient from '@/src/utils/axios';
import {handleApiError} from '@/src/utils/handleApiError';

async function paymentRequest(settings?:PaymentSettings):Promise<PaymentSettings>{
 try{return settings?(await apiClient.post<PaymentSettings>(apiRoutes.paymentSettings,settings)).data:(await apiClient.get<PaymentSettings>(apiRoutes.paymentSettings,{headers:{'Cache-Control':'no-store'}})).data;}
 catch(error){throw new Error(handleApiError(error,'Unable to load payment settings.'));}
}
export function useFetchPaymentSettings(){return useQuery({queryKey:['payment-settings'],queryFn:()=>paymentRequest(),retry:false});}
export function useSavePaymentSettings(onSaved:()=>void){
 const client=useQueryClient();return useMutation({mutationFn:(value:PaymentSettings)=>paymentRequest(value),onSuccess:async value=>{
  client.setQueryData(['payment-settings'],value);onSaved();await client.invalidateQueries({queryKey:['fast2sms-settings']});
 }});
}
const headerKey=['payment-request-header'];
async function headerRequest(image?:File):Promise<{url:string}>{
 const body=new FormData();if(image)body.set('image',image);
 const response=await fetch(apiRoutes.paymentHeader,image?{method:'POST',body}:{cache:'no-store'});
 const result=await response.json();if(!response.ok)throw new Error(result.error||'Unable to load the header image.');return result;
}
export function useFetchPaymentHeader(){return useQuery({queryKey:headerKey,queryFn:()=>headerRequest(),staleTime:1800000,refetchInterval:1800000,retry:false});}
export function useSavePaymentHeader(onSaved:()=>void){
 const client=useQueryClient();return useMutation({mutationFn:(image:File)=>headerRequest(image),onSuccess:data=>{client.setQueryData(headerKey,data);onSaved();}});
}
async function readTemplates():Promise<MasterTemplate[]>{
 try{return (await apiClient.get<MasterTemplate[]>(apiRoutes.templateMaster,{headers:{'Cache-Control':'no-store'}})).data;}
 catch(error){throw new Error(handleApiError(error,'Unable to load templates.'));}
}
async function saveTemplate(input:{template:MasterTemplate;editing:boolean}):Promise<MasterTemplate>{
 try{return (await apiClient.post<MasterTemplate>(apiRoutes.templateMaster,input)).data;}
 catch(error){throw new Error(handleApiError(error,'Unable to load templates.'));}
}
export function useFetchTemplateMaster(){return useQuery({queryKey:['template-master'],queryFn:()=>readTemplates(),retry:false});}
export function useSaveTemplateMaster(onSaved:()=>void){
 const client=useQueryClient();return useMutation({mutationFn:(input:{template:MasterTemplate;editing:boolean})=>saveTemplate(input),onSuccess:async()=>{
  onSaved();await Promise.all([client.invalidateQueries({queryKey:['template-master']}),client.invalidateQueries({queryKey:['fast2sms-settings']})]);
 }});
}
