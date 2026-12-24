import {useMutation,useQuery} from '@tanstack/react-query';
import type {CampaignDetail,QueueResult} from '@/src/types/campaignTypes';
import {apiRoutes} from '@/src/routes/apiRoutes';
import apiClient from '@/src/utils/axios';
import {handleApiError} from '@/src/utils/handleApiError';
export function useFetchCampaignHistory(path:string,page:number,enabled:boolean){
 return useQuery({queryKey:[path,page],queryFn:async()=>{
  try{return (await apiClient.get(apiRoutes.history(path,page))).data;}
  catch(error){throw new Error(handleApiError(error,'Please try again.'));}
 },enabled,retry:1,refetchInterval:10000});
}
export function useFetchCampaignDetails(id:string){
 return useQuery<CampaignDetail>({queryKey:['campaign-details',id],queryFn:async()=>{
  try{return (await apiClient.get<CampaignDetail>(apiRoutes.campaignResults(id))).data;}
  catch(error){throw new Error(handleApiError(error,'Could not load recipients.'));}
 },refetchInterval:10000,retry:1});
}
async function post<T>(path:string,body:unknown,fallback='Please try again.'):Promise<T>{
 try{return (await apiClient.post<T>(path,body)).data;}
 catch(error){throw new Error(handleApiError(error,fallback));}
}
export function useCreateCampaign(){return useMutation({mutationFn:(body:unknown)=>post<{id:string}>(apiRoutes.campaigns,body)});}
export function useSendCampaign(){return useMutation({mutationFn:({id,...body}:{id:string;confirmed:boolean;allow_resend?:boolean})=>post<QueueResult>(apiRoutes.campaignSend(id),body)});}
export function useCreateUploadedCampaign(){return useMutation({mutationFn:(body:unknown)=>post<{id:string}>(apiRoutes.unpaidCampaigns,body,'Unable to send. Try again.')});}
export function useCreateReceipt(){return useMutation({mutationFn:(body:unknown)=>post<{id:string}>(apiRoutes.receipts,body,'Could not confirm the queue status. Check history before starting another receipt.')});}
export function useResumeCampaign(){return useMutation({mutationFn:(id:string)=>post<{busy:boolean;processed:number}>(apiRoutes.queueProcess,{campaignId:id},'Unable to resume queue.')});}
export function useStopCampaign(){return useMutation({mutationFn:({id,remove}:{id:string;remove:boolean})=>post(apiRoutes.campaignAction(id,remove?'delete':'cancel'),{confirmed:true})});}
export async function previewUnpaidFile(file:File){
 const body=new FormData();body.set('file',file);body.set('kind','UNPAID');
 const response=await fetch(apiRoutes.importsPreview,{method:'POST',body});const data=await response.json();
 if(!response.ok)throw new Error(data.error);return data;
}
