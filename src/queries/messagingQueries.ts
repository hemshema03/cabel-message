import {useQuery} from '@tanstack/react-query';
import type {Template} from '@/lib/message-templates';
import {apiRoutes} from '@/src/routes/apiRoutes';
import apiClient from '@/src/utils/axios';
export function useMessagingSettings(){
 return useQuery({queryKey:['fast2sms-settings'],queryFn:async():Promise<{configured:boolean;missing:string[];templates:Template[]}>=>{
  try{return (await apiClient.get<{configured:boolean;missing:string[];templates:Template[]}>(apiRoutes.messagingSettings)).data;}
  catch{throw new Error('Unable to load Fast2SMS settings.');}
 },retry:1,staleTime:25000,refetchInterval:30000});
}
