import {useMutation,useQueryClient} from '@tanstack/react-query';
import {apiRoutes} from '@/src/routes/apiRoutes';
import apiClient from '@/src/utils/axios';
import {handleApiError} from '@/src/utils/handleApiError';
import type {LoginRequest} from '@/src/types/authTypes';
export function useLogin(){const cache=useQueryClient();return useMutation({mutationFn:async(body:LoginRequest)=>{
 try{await apiClient.post(apiRoutes.login,body);}
 catch(error){throw new Error(handleApiError(error,'Please check your email and password.'));}
 },onSuccess:()=>cache.clear()});}
export function useLogout(){const cache=useQueryClient();return useMutation({mutationFn:async()=>{
 try{return (await apiClient.post(apiRoutes.logout,{})).data;}
 catch(error){throw new Error(handleApiError(error,'Please try again.'));}
 },onSuccess:()=>cache.clear()});}
