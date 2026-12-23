import axios from 'axios';

export function handleApiError(error:unknown,fallback:string):string{
 if(axios.isAxiosError(error)){
  const data:unknown=error.response?.data;
  if(data&&typeof data==='object'&&'error' in data&&typeof data.error==='string'&&data.error)return data.error;
 }
 return fallback;
}
