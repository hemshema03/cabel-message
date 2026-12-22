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
 if(!editable)return <div className="space-y-2 text-sm">
  {header.isLoading&&<p>Loading payment request image…</p>}
  {header.error&&<p role="alert">{header.error.message}</p>}
  {header.data&&<Image unoptimized src={header.data.url} width={360} height={240} className="h-auto max-w-full rounded" alt="WhatsApp payment request header"/>}
 </div>;
 return <div className="overflow-hidden rounded-2xl border border-[#eadfe3] bg-white shadow-[0_8px_30px_rgba(64,33,47,0.04)] text-sm">
  <div className="border-b border-[#f2eaed] px-5 py-5 sm:px-7"><div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f1effc] text-lg text-[#7564bd]" aria-hidden="true">▧</span><div><h2 className="text-base font-bold text-[#292f3a]">Message image</h2><p className="mt-1 text-sm leading-6 text-sv-muted">Choose the banner shown above your payment request.</p></div></div></div>
  <div className="grid gap-5 px-5 py-5 sm:px-7 sm:py-6 md:grid-cols-[minmax(0,250px)_minmax(0,1fr)] md:items-center"><div className="overflow-hidden rounded-xl border border-[#eee6e9] bg-[#f9f7f8] p-2">
  {header.isLoading&&<p>Loading payment request image…</p>}
  {header.error&&<p role="alert">{header.error.message}</p>}
  {header.data&&<Image unoptimized src={header.data.url} width={360} height={240} className="h-auto w-full rounded-lg" alt="WhatsApp payment request header"/>}
  </div><div className="space-y-3"><div><p className="font-semibold text-[#444b55]">Default banner</p><p className="mt-1 text-xs leading-5 text-sv-muted">JPG or PNG, up to 3 MB. Changes apply to new campaigns.</p></div>
   <input className="block max-w-full text-xs text-sv-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#f6edf1] file:px-3 file:py-2 file:font-semibold file:text-sv-primary" key={upload.data?.url} aria-label="New payment request image" type="file" accept="image/jpeg,image/png" disabled={upload.isPending} onChange={event=>{
    setFile(event.target.files?.[0]);
    upload.reset();
   }}/>
   <button type="button" className="sv-button min-h-10 rounded-lg border-[#decbd3] bg-white px-4 text-sv-primary" disabled={!file||upload.isPending||file.size>3145728} onClick={()=>file&&upload.mutate(file)}>
    {upload.isPending?'Saving…':'Save default image'}
   </button>
   {file&&file.size>3145728&&<p role="alert">Image exceeds 3 MB.</p>}
   {upload.error&&<p role="alert">{upload.error.message}</p>}
   {upload.isSuccess&&<p role="status">Default image saved in Supabase.</p>}
  </div></div>
 </div>;
}
