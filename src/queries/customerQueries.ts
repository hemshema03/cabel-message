import {useMutation,useQuery} from '@tanstack/react-query';
import {apiRoutes} from '@/src/routes/apiRoutes';
import type {CustomerDirectory,Recipient} from '@/src/types/customerTypes';
import apiClient from '@/src/utils/axios';
import {handleApiError} from '@/src/utils/handleApiError';

export async function customerAccountsRequest(payload?:unknown){
 const upload=payload instanceof FormData;
 const response=await fetch(apiRoutes.customerAccounts,payload===undefined?undefined:{method:'POST',headers:upload?undefined:{'Content-Type':'application/json'},body:upload?payload:JSON.stringify(payload)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'Unable to load customer accounts.');
 return result;
}
export function useFetchCustomers(enabled=true,staleTime?:number){
 return useQuery<CustomerDirectory>({queryKey:['customer-accounts'],queryFn:()=>customerAccountsRequest(),enabled,retry:false,...(staleTime===undefined?{}:{staleTime})});
}
export function useSaveCustomerAccounts(){return useMutation({mutationFn:(payload:unknown)=>customerAccountsRequest(payload)});}
export function useFetchUnpaidCustomers(){
 return useQuery<Recipient[]>({queryKey:['unpaid-accounts'],queryFn:async()=>{
  try{return (await apiClient.get<Recipient[]>(apiRoutes.unpaidAccounts)).data;}
  catch(error){throw new Error(handleApiError(error,'Could not load unpaid customers.'));}
 }});
}
export function useFetchCollectionAgents(){
 return useQuery<string[]>({queryKey:['collection-agents'],queryFn:async()=>{
  try{return (await apiClient.get<string[]>(apiRoutes.collectionAgents)).data;}
  catch(error){throw new Error(handleApiError(error,'Unable to load customers. Please try again.'));}
 },retry:1});
}
export async function fetchAnnouncementRecipients(agent:string):Promise<Recipient[]>{
 const params=new URLSearchParams(agent?{agent}:{});
 try{return (await apiClient.get<Recipient[]>(apiRoutes.announcementRecipients+'?'+params)).data;}
 catch(error){throw new Error(handleApiError(error,'Unable to load customers. Please try again.'));}
}
export function useFetchAnnouncementRecipients(){return useMutation({mutationFn:fetchAnnouncementRecipients});}
export function useAnnouncementAudience(agent:string,enabled=true){
 return useQuery({queryKey:['announcement-audience',agent],queryFn:()=>fetchAnnouncementRecipients(agent),enabled,retry:1});
}
