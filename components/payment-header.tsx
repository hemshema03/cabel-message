'use client';
import Image from 'next/image';
import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';

const queryKey=['payment-request-header'];
async function request(image?:File):Promise<{url:string}>{
 const body=new FormData();
 if(image)body.set('image',image);
 const response=await fetch('/api/settings/payment-header',image?{method:'POST',body}:{cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Unable to load the header image.');
 return result;
}

export default function PaymentHeader({editable=false}:{editable?:boolean}){
 const client=useQueryClient();
 const [file,setFile]=useState<File>();
 const header=useQuery({queryKey,queryFn:()=>request(),staleTime:1800000,refetchInterval:1800000,retry:false});
 const upload=useMutation({mutationFn:(image:File)=>request(image),onSuccess:data=>{
  client.setQueryData(queryKey,data);
  setFile(undefined);
 }});
 return <div className="space-y-2 text-sm">
  {editable&&<h2 className="text-lg font-semibold">Default image · Payment request 51984</h2>}
  {header.isLoading&&<p>Loading payment request image…</p>}
  {header.error&&<p role="alert">{header.error.message}</p>}
  {header.data&&<Image unoptimized src={header.data.url} width={360} height={240} className="h-auto max-w-full rounded" alt="WhatsApp payment request header"/>}
  {editable&&<>
   <p>Replacing the image affects new campaigns only. Choose a JPG or PNG up to 3 MB.</p>
   <input key={upload.data?.url} aria-label="New payment request image" type="file" accept="image/jpeg,image/png" disabled={upload.isPending} onChange={event=>{
    setFile(event.target.files?.[0]);
    upload.reset();
   }}/>
   <button type="button" className="sv-button bg-sv-primary text-white" disabled={!file||upload.isPending||file.size>3145728} onClick={()=>file&&upload.mutate(file)}>
    {upload.isPending?'Saving…':'Save default image'}
   </button>
   {file&&file.size>3145728&&<p role="alert">Image exceeds 3 MB.</p>}
   {upload.error&&<p role="alert">{upload.error.message}</p>}
   {upload.isSuccess&&<p role="status">Default image saved in Supabase.</p>}
  </>}
 </div>;
}
